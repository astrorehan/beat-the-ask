// Read the Anchor account bytes in node, in the store and in a downloaded
// copy. Keep a single decoder for the recorded prices, lanes and takes.
import bs58 from 'bs58';
import { sha256 } from '@noble/hashes/sha2';
import { runUntil } from './rules.js';

const text = new TextDecoder('utf-8', { fatal: true });
const marketTag = sha256('account:Market').slice(0, 8);
const recordTag = sha256('account:Record').slice(0, 8);

function readAccount(bytes, name) {
  const d = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const view = new DataView(d.buffer, d.byteOffset, d.byteLength);
  const wanted = name === 'Market' ? marketTag : recordTag;
  if (d.length < 8 || wanted.some((value, i) => value !== d[i]))
    throw Error('Unexpected account for ' + name);
  let head = 8;
  const raw = (n) => {
    if (head + n > d.length) throw Error('Truncated ' + name + ' account.');
    const slice = d.subarray(head, head + n);
    head += n;
    return slice;
  };
  const byte = () => raw(1)[0];
  const short = () => {
    raw(2);
    return view.getUint16(head - 2, true);
  };
  const int = () => {
    raw(4);
    return view.getUint32(head - 4, true);
  };
  const long = () => {
    raw(8);
    const n = Number(view.getBigUint64(head - 8, true));
    if (!Number.isSafeInteger(n)) throw Error('Ledger integer exceeds safe display range.');
    return n;
  };
  const pub = () => {
    const src = raw(32);
    return src.some((v) => v !== 0) ? bs58.encode(src) : null;
  };
  const take = () => ({ player: pub(), notes: [...raw(32)], points: byte() });
  return { raw, byte, short, int, long, pub, take };
}

export function decodeMarket(data) {
  const { pub, int, long, raw, byte } = readAccount(data, 'Market');
  const authority = pub(),
    audits = int(),
    issued = int(),
    tradeCount = int(),
    deposits = int();
  const maskBytes = raw(8);
  const mask = new DataView(maskBytes.buffer, maskBytes.byteOffset, 8).getBigUint64(0, true);
  const used = Array.from({ length: 64 }, (_, i) => Boolean(mask & (1n << BigInt(i))));
  const liveEnd = Array.from({ length: 3 }, long),
    head = byte(),
    available = byte();
  const slots = Array.from({ length: 32 }, () => ({
    ms: long(),
    rates: Array.from({ length: 3 }, long),
  }));
  const tape = Array.from({ length: available }, (_, i) => slots[(head + 32 - available + i) % 32]);
  const count = int();
  if (count > 128 || available > 32 || head > 31) throw Error('Invalid ledger capacity.');
  const members = Array.from({ length: count }, () => ({
    key: pub(),
    balance: int(),
    cashNonce: int(),
    active: int(),
    until: long(),
    royalties: long(),
  }));
  return { authority, audits, issued, tradeCount, deposits, used, liveEnd, tape, members };
}

export function decodeRecord(data) {
  const { raw, pub, int, long, byte, short, take } = readAccount(data, 'Record');
  const rec = {
    authority: pub(),
    audits: int(),
    mint: pub(),
    custody: pub(),
    artist: pub(),
    owner: pub(),
    serial: int(),
    revision: int(),
    external: !!byte(),
    source: byte(),
    asset: byte(),
    artwork: byte(),
    mix: byte(),
    title: text.decode(raw(24)).replace(/\0+$/, ''),
    firstMs: long(),
    intervals: Array.from({ length: 32 }, short),
    prices: Array.from({ length: 32 }, long),
  };
  const bits = raw(8);
  rec.lanes = Array.from({ length: 32 }, (_, i) => (bits[i >> 2] >> (2 * (i % 4))) & 3);
  rec.ask = int();
  rec.minimum = int();
  rec.assist = take();
  rec.run = { ...take(), startsAt: long(), lagMs: short(), attempted: int() };
  rec.run.until = runUntil(rec.run);
  rec.lead = take();
  rec.backing = take();
  rec.trades = int();
  rec.sale = {
    seller: pub(),
    buyer: pub(),
    helper: pub(),
    when: long(),
    original: int(),
    minimum: int(),
    price: int(),
    reward: int(),
    score: byte(),
    assistance: byte(),
  };
  return rec;
}
