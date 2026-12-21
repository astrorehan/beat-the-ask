import { test } from 'node:test';
import clockEdge from './fixtures/rpc-clock.json' with { type: 'json' };
import assert from 'node:assert/strict';
import { Shop } from '../server/shop.mjs';
import { verifyReceipt } from '../server/verify.mjs';
import { Storage, seal } from '../server/storage.mjs';
import { customer, single, fakeClock } from './customer.mjs';

function setup() {
  const storage = new Storage();
  storage.retainMemory = true;
  const time = fakeClock();
  const open = () => new Shop({ stock: single, storage, now: () => time.ms });
  const s = open(),
    a = customer(s),
    b = customer(s);
  a.act('join');
  b.act('join');
  return { open, s, storage, time, a, b };
}

test('fresh SBF replay of signed duet, mint, transfers, credits and owner overdub', () => {
  const { open, s, storage, time, a, b } = setup();
  a.perform(time, 1, 40);
  const pass = a.act('finish', { mode: 1 }, 1);
  b.perform(time, 1, 32);
  const bought = b.act('buy', { played: true, expected: 8600 }, 1);
  b.act('withdraw', { amount: 9000, nonce: 0 });
  b.act('deposit', { amount: 9000, nonce: 1 });
  b.act('withdrawToken', {}, 1);
  const again = open(),
    user = customer(again, b.pair),
    owner = customer(again, a.pair);
  user.act('sendToken', { recipient: a.actor }, 1);
  owner.act('depositToken', {}, 1);
  owner.perform(time, 1, 9);
  owner.act('finish', { mode: 2 }, 1);
  owner.act('gift', { recipient: b.actor }, 1);
  user.act('list', { ask: 10400, minimum: 4000 }, 1);
  owner.act('buy', { played: false, expected: 10400 }, 1);
  const results = new Map();
  for (const [id, receipt] of storage.memory)
    if (id !== 'ledger') results.set(id, verifyReceipt(receipt, s.authority));
  assert.equal(results.size, 14);
  assert.equal(results.get(pass.receipt).points, 40);
  const sale = results.get(bought.receipt);
  assert.equal(sale.payment, 8600);
  assert.equal(sale.assistance, 100);
  assert.equal(sale.strikes, 16);
  assert.equal(sale.transactionsReplayed, 19);
});

test('operator signature alone cannot validate a missing tap, a changed owner or the wrong signer', () => {
  const { s, storage, time, a, b } = setup();
  a.perform(time, 1, 11);
  const { receipt } = a.act('buy', { played: true, expected: 11700 }, 1);
  const good = storage.receipt(receipt);
  assert.equal(verifyReceipt(good).points, 11);
  assert.throws(() => verifyReceipt(good, b.actor), /signature/);
  assert.throws(() => verifyReceipt({ ...good, program: b.actor }), /signature/);
  const bad = structuredClone(good);
  bad.payload.actor = b.actor;
  assert.throws(() => verifyReceipt(bad), /signature/);
  function tamper(change) {
    const updated = structuredClone(good.payload);
    change(updated);
    const signed = seal(storage.operator, 'bta.receipt.v1', updated);
    assert.throws(() => verifyReceipt(signed, s.authority));
  }
  tamper((p) => p.taps.pop());
  tamper((p) => p.taps.push(p.taps[0]));
  tamper((p) => (p.actor = b.actor));
  tamper((p) => p.transaction.units++);
  tamper((p) => p.taps[0].units--);
  tamper((p) => p.snapshot.vaultLamports++);
  tamper((p) => (p.marketDelegation.signature = p.recordDelegation.signature));
  tamper((p) => (p.snapshot.marketAfter = p.snapshot.marketBefore));
  tamper((p) => (p.snapshot.recordAfter = p.snapshot.recordBefore));
  tamper((p) => (p.binarySha256 = '00'.repeat(32)));
  tamper((p) => {
    const tx = Buffer.from(p.taps[0].bytes, 'base64');
    tx[72] ^= 127;
    p.taps[0].bytes = tx.toString('base64');
  });
});

test('clock boundaries on local RPC receipts reproduce the validator compute counts exactly', () => {
  // A real signed take. Its first tap was submitted in the first millisecond
  // of a new second while the ER still exposed the previous Clock tick.
  const operator = 'E1MyTY7SDvWHvjSH5ZS5D4QMmcUzBMm7h459hTaob1ym';
  const before = structuredClone(clockEdge);
  assert.equal(clockEdge.payload.taps[0].estimatedClock, true);
  assert.equal(clockEdge.payload.taps[12].estimatedClock, false);
  const replay = verifyReceipt(clockEdge, operator);
  assert.equal(replay.clockCorrections, 8);
  assert.equal(replay.transactionsReplayed, 35);
  assert.equal(replay.strikes, 32);
  assert.equal(replay.points, 62);
  assert.equal(replay.computeUnits, 1166089);
  assert.deepEqual(clockEdge, before);
  const changed = structuredClone(clockEdge);
  changed.payload.taps[0].units++;
  assert.throws(() => verifyReceipt(changed, operator), /signature/);
});
