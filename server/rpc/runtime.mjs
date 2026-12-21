// The operator chooses the transport at startup. No browser action can
// activate a public network or select an RPC endpoint.
import { Connection } from '@solana/web3.js';
import bs58 from 'bs58';
import { setTimeout as delay } from 'node:timers/promises';
import { key, RuleError } from '../codec.mjs';
import { PROGRAM } from '../instructions.mjs';
import { BASE, ER, buildTx, failure, sponsor } from '../runtime.mjs';

// An ER can reject a tap during preflight without returning the Anchor log.
// Only decode errors of our tap instruction. In particular, a failure of the
// Ed25519 instruction at index 0 or an ambiguous network error is never a miss.
const tapRules = new Map([
  [6016, ['Clock', 'The signed time is outside the permitted on-chain window.']],
  [6024, ['Expired', 'The play window has ended.']],
  [6027, ['Timing', 'That input is outside its beat or uses an unknown key.']],
  [6028, ['Attempt', 'That beat has already been attempted.']],
]);
export function tapRejection(label, tx, error) {
  if (label !== 'tap' || !tx.instructions[1]?.programId.equals(PROGRAM)) return null;
  const instruction = error?.InstructionError;
  const match = error?.transactionMessage?.match(
    /Error processing Instruction 1: custom program error: (0x[0-9a-f]+)\b/i,
  );
  const number = instruction?.[0] === 1 ? instruction[1]?.Custom : Number(match?.[1]);
  const rule = tapRules.get(number);
  return rule ? new RuleError(rule[1], rule[0]) : null;
}

export async function until(check, message, limit = 9000, ms = 35) {
  const deadline = Date.now() + limit;
  do {
    const ready = await check();
    if (ready) return ready;
    await delay(ms);
  } while (Date.now() < deadline);
  throw Error(message);
}
const address = (a) => key(a).toBase58();
function link(url) {
  const endpoint = new URL(url);
  if (endpoint.hostname !== '127.0.0.1' || endpoint.protocol !== 'http:')
    throw Error('Expected a loopback validator.');
  return new Connection(url, { commitment: 'processed', disableRetryOnRateLimit: true });
}
export class RpcTransport {
  constructor({ connections, validator, cluster, engine, binary }, operator) {
    this.binary = binary;
    this.cluster = cluster;
    this.engine = engine;
    this.connections = connections;
    this.cache = { [BASE]: new Map(), [ER]: new Map() };
    this.rents = new Map();
    this.head = {};
    this.operator = operator;
    this.sign = sponsor(operator);
    this.authority = operator.publicKey;
    this.validator = key(validator);
    this.sequence = 0;
  }
  async loadNetwork() {
    const base = this.connections[BASE];
    for (const size of [0, 40, 82]) {
      const rent = await base.getMinimumBalanceForRentExemption(size);
      if (!Number.isSafeInteger(rent) || rent <= 0) throw Error('Rent is unavailable.');
      this.rents.set(size, rent);
    }
    await this.heads();
  }
  rent(size) {
    if (!this.rents.has(size)) throw Error('Unknown rent amount for ' + size + ' bytes.');
    return this.rents.get(size);
  }
  get(addr, layer = ER) {
    return this.cache[layer].get(address(addr)) ?? null;
  }
  async read(layer, addrs) {
    const connection = this.connections[layer];
    const list = addrs.map(key);
    const rows = await connection.getMultipleAccountsInfo(list);
    return rows.map((row, i) => {
      const ref = address(list[i]);
      const value = row
        ? {
            owner: address(row.owner),
            key: ref,
            data: Buffer.from(row.data),
            lamports: row.lamports,
            executable: row.executable,
          }
        : null;
      this.cache[layer].set(ref, value);
      return value;
    });
  }
  async headFor(layer) {
    const { blockhash } = await this.connections[layer].getLatestBlockhash('processed');
    this.head[layer] = blockhash;
  }
  async heads() {
    await Promise.all([this.headFor(BASE), this.headFor(ER)]);
  }
  async canWrite(ixs, label) {
    await this.headFor(ER);
    const tx = this.sign(this.tx(ER, ixs, label));
    const encoded = tx.serialize({ verifySignatures: false }).toString('base64');
    const response = await fetch(this.connections[ER].rpcEndpoint, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'simulateTransaction',
        params: [encoded, { encoding: 'base64', sigVerify: true, commitment: 'processed' }],
      }),
    });
    const { result, error } = await response.json();
    if (!response.ok || error || !result?.value)
      throw Error('Could not simulate the delegation readiness check.');
    const { err, logs } = result.value;
    if (err === 'InvalidWritableAccount') return false;
    if (err) throw failure(err, logs ?? []);
    return true;
  }
  tx(layer, ixs, label) {
    return buildTx(this.authority, this.head[layer], ixs, label);
  }
  async send(layer, ixs, label, signers = []) {
    await this.headFor(layer);
    const tx = this.tx(layer, ixs, label);
    if (signers.length) tx.partialSign(...signers);
    return this.submit(layer, tx, label);
  }
  async submit(layer, tx, label) {
    const rpc = this.connections[layer];
    const ts = Date.now(),
      start = performance.now();
    tx = this.sign(tx);
    const bytes = tx.serialize({ verifySignatures: false });
    let signature;
    // A refusal can itself land with a signature on an ER. Do not
    // resubmit or rescore the same note after any ambiguous response.
    try {
      signature = await rpc.sendRawTransaction(bytes, {
        preflightCommitment: 'processed',
        maxRetries: 1,
      });
      if (signature !== bs58.encode(tx.signature))
        throw Error('The RPC returned a different signature.');
    } catch (err) {
      const refused = tapRejection(label, tx, err);
      if (refused) throw refused;
      if (err.logs) throw failure(err.message, err.logs);
      throw new Error('RPC failed on ' + label + '. ' + err.message, { cause: err });
    }
    const receipt = await until(
      async () => {
        const row = await rpc.getTransaction(signature, {
          commitment: 'confirmed',
          maxSupportedTransactionVersion: 0,
        });
        if (row && row.transaction?.signatures?.[0] !== signature)
          throw Error('Unexpected confirmation signature.');
        if (row?.meta?.err) {
          const refused = tapRejection(label, tx, row.meta.err);
          throw refused ?? failure(row.meta.err, row.meta.logMessages ?? []);
        }
        return row?.meta && row;
      },
      'Confirmation is unavailable for ' + signature,
      this.cluster === 'devnet' ? 35_000 : 10_000,
      layer === BASE ? (this.cluster === 'devnet' ? 660 : 40) : 12,
    );
    const { slot, blockTime, meta } = receipt;
    const elapsed = performance.now() - start;
    return {
      label,
      target: layer,
      cluster: this.cluster,
      sequence: ++this.sequence,
      slot,
      ts,
      blockTime: blockTime ?? Math.floor(ts / 1000),
      estimatedClock: blockTime === null,
      signature,
      bytes: bytes.toString('base64'),
      units: meta.computeUnitsConsumed,
      payerChange: meta.postBalances[0] - meta.preBalances[0],
      networkFee: meta.fee,
      rpcMs: +elapsed.toFixed(2),
    };
  }
}

export class RpcRuntime extends RpcTransport {
  constructor({ base, rollup, validator }, operator) {
    super(
      {
        cluster: 'local-rpc',
        engine: 'Surfpool + MagicBlock',
        validator,
        connections: { [BASE]: link(base), [ER]: link(rollup) },
      },
      operator,
    );
  }
  async boot() {
    const base = this.connections[BASE];
    const version = await base.getVersion();
    if (!version['surfnet-version']) throw Error('Expected Surfpool.');
    await base.requestAirdrop(this.authority, 20_000_000_000);
    await until(() => base.getBalance(this.authority), 'Local airdrop unavailable.');
    await this.loadNetwork();
  }
}
