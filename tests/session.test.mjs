import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shop } from '../server/shop.mjs';
import { Storage } from '../server/storage.mjs';
import { openSession, SESSION_MS } from '../server/session.mjs';
import { verifyReceipt } from '../server/verify.mjs';
import { customer, fakeClock } from './customer.mjs';
import { sample } from './price-sample.mjs';

test('a shared SOL session freezes 32 fresh quotes, ranks completed offers and survives restart and rotation', () => {
  const clock = fakeClock(),
    storage = new Storage();
  storage.retainMemory = true;
  const create = () => new Shop({ stock: [], now: () => clock.ms, storage });
  let shop = create();
  const fill = () => {
    for (let i = 0; i < 32; i++) {
      clock.ms += 500;
      shop.observe({ ms: clock.ms, accounts: [0, 1, 2].map((j) => sample(clock.ms, j)) });
    }
  };
  assert.throws(() => openSession(shop, null), { code: 'Warming' });
  fill();
  const { serial } = openSession(shop, null);
  const r = shop.state().records[0];
  assert.equal(r.source, 2);
  assert.deepEqual(
    r.prices,
    shop.feed().stamps.map((x) => x.rates[2]),
  );
  assert.equal(verifyReceipt(storage.receipt(r.proof.press), shop.authority).action, 'press');
  assert.equal(openSession(shop, null).serial, serial);
  assert.equal(shop.records.size, 1);
  const a = customer(shop),
    b = customer(shop);
  a.act('join');
  b.act('join');
  a.act('start', {}, 1);
  a.act('finish', { mode: 0 }, 1);
  assert.equal(a.record(1).session.rounds, 0);
  a.perform(clock, 1, 40);
  a.act('finish', { mode: 1 }, 1);
  b.perform(clock, 1, 32);
  b.act('buy', { expected: 8600, played: true }, 1);
  const { session } = b.record(1);
  assert.deepEqual(
    session.leaders.map((x) => x.offer),
    [8600, 8800],
  );
  assert.equal(session.rounds, 2);
  assert.equal(session.leaders[0].actor, b.actor);
  shop = create();
  assert.deepEqual(shop.state().records[0].session, session);
  clock.ms += SESSION_MS;
  assert.throws(() => openSession(shop, null), { code: 'Revision' });
  assert.throws(() => openSession(shop, r.mint), { code: 'Warming' });
  fill();
  assert.equal(openSession(shop, r.mint).serial, 2);
  assert.notEqual(shop.state().records[1].mint, r.mint);
  assert.equal(shop.state().records[0].owner, b.actor);
  assert.ok(shop.audit());
});
