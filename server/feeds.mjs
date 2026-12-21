import { FEEDS, ORACLE } from './instructions.mjs';
import { ER } from './runtime.mjs';

export const ORACLE_WS = 'wss://devnet-as.magicblock.app';
const pricesID = ORACLE.toBase58();

// Account subscriptions can arrive in different orders. Accept exactly one
// simultaneous triplet per half second. Preserve the entire account data for
// the SBF checks rather than sending the program a client-computed price.
export class FrameAssembler {
  constructor() {
    this.groups = new Map();
    this.last = -1;
  }
  ingest(index, account, now) {
    if (
      !Number.isInteger(index) ||
      !FEEDS[index] ||
      account?.owner !== pricesID ||
      !Array.isArray(account.data) ||
      typeof account.data[0] !== 'string' ||
      account.data[0].length > 8192 ||
      account.data[1] !== 'base64'
    )
      return null;
    const bytes = Buffer.from(account.data[0], 'base64');
    if (
      bytes.length < 141 ||
      bytes.toString('base64') !== account.data[0] ||
      bytes[40] !== 1 ||
      !bytes.subarray(41, 73).equals(FEEDS[index].toBuffer())
    )
      return null;
    const ms = Number(bytes.readBigUInt64LE(133));
    const value = Number(bytes.readBigInt64LE(73));
    if (
      !Number.isSafeInteger(ms) ||
      !Number.isSafeInteger(value) ||
      value <= 0 ||
      now - ms > 2000 ||
      ms > now + 350 ||
      Math.floor(ms / 1000) !== Number(bytes.readBigInt64LE(93))
    )
      return null;
    if (Math.floor(ms / 500) <= Math.floor(this.last / 500) || ms < this.last + 200) return null;
    let group = this.groups.get(ms);
    if (!group) {
      group = new Map();
      this.groups.set(ms, group);
      if (this.groups.size > 8) this.groups.delete(this.groups.keys().next().value);
    }
    group.set(index, bytes);
    if (group.size !== 3) return null;
    this.last = ms;
    this.groups.clear();
    return { ms, accounts: [group.get(0), group.get(1), group.get(2)] };
  }
}

export function subscribePrices({
  onFrame,
  onStatus = () => {},
  url = ORACLE_WS,
  now = Date.now,
  WebSocketClass = WebSocket,
}) {
  let current = null,
    reconnect = null,
    health = null,
    stopped = false,
    attempt = 0,
    lastActivity = now();
  const assembler = new FrameAssembler();
  function recover() {
    if (stopped || reconnect) return;
    clearInterval(health);
    onStatus('reconnecting');
    reconnect = setTimeout(
      () => {
        reconnect = null;
        if (!stopped) connect();
      },
      Math.min(30000, 1000 * 2 ** Math.min(attempt++, 5)),
    );
    reconnect.unref?.();
  }
  function disconnect(socket) {
    if (current !== socket) return;
    current = null;
    // Never complete one price triplet from two different subscriptions.
    // Retain the last complete stamp to reject replay on reconnect.
    assembler.groups.clear();
    try {
      socket.close();
    } catch {
      /* socket may already be closed */
    }
    recover();
  }
  function connect() {
    if (stopped) return;
    onStatus('connecting');
    lastActivity = now();
    const pending = new Map();
    let ws;
    try {
      ws = new WebSocketClass(url);
    } catch {
      recover();
      return;
    }
    current = ws;
    health = setInterval(() => {
      if (now() - lastActivity > 6500) disconnect(ws);
    }, 1200);
    health.unref?.();
    ws.onopen = () => {
      if (current !== ws) return;
      try {
        FEEDS.forEach((pub, i) =>
          ws.send(
            JSON.stringify({
              jsonrpc: '2.0',
              id: i + 1,
              method: 'accountSubscribe',
              params: [pub.toBase58(), { commitment: 'processed', encoding: 'base64' }],
            }),
          ),
        );
      } catch {
        disconnect(ws);
      }
    };
    ws.onmessage = (ev) => {
      if (current !== ws || stopped) return;
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      if (msg.error) {
        disconnect(ws);
        return;
      }
      if (
        Number.isInteger(msg.id) &&
        msg.id >= 1 &&
        msg.id <= 3 &&
        Number.isSafeInteger(msg.result)
      ) {
        if (pending.has(msg.result) || [...pending.values()].includes(msg.id - 1)) return;
        pending.set(msg.result, msg.id - 1);
        return;
      }
      if (msg.method !== 'accountNotification') return;
      const frame = assembler.ingest(
        pending.get(msg.params?.subscription),
        msg.params?.result?.value,
        now(),
      );
      if (!frame) return;
      lastActivity = now();
      attempt = 0;
      onFrame(frame);
    };
    ws.onerror = () => disconnect(ws);
    ws.onclose = () => disconnect(ws);
  }
  connect();
  return () => {
    stopped = true;
    clearTimeout(reconnect);
    clearInterval(health);
    if (current) disconnect(current);
  };
}

export function ingestLocal(runtime, contract, { accounts }) {
  // A live ER oracle account can have zero lamports. MagicSVM would discard it,
  // so add local rent only. No price byte or timestamp is rewritten.
  for (let i = 0; i < 3; i++) {
    const data = accounts[i];
    runtime.restore({ key: FEEDS[i], owner: ORACLE, data, lamports: runtime.rent(data.length) });
  }
  return runtime.send(ER, contract.sample(), 'sample');
}
