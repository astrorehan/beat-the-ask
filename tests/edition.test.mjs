import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shop } from '../server/shop.mjs';
import { Storage, seal } from '../server/storage.mjs';
import { customer, single, fakeClock } from './customer.mjs';
import { openEdition, collectEdition, purchasedDuet, saleEdition } from '../web/edition.js';
import { contributions, purchasedDuets } from '../web/contributions.js';
import { confirmedPurchase } from '../web/collection.js';

function fixture() {
  const storage = new Storage(),
    time = fakeClock();
  const s = new Shop({ storage, stock: single, now: () => time.ms });
  const a = customer(s),
    b = customer(s);
  const room = {
    get state() {
      return s.state();
    },
    receipt: (id) => storage.receipt(id),
  };
  const copy = () => collectEdition(room, room.state.records[0]);
  return { time, storage, s, a, b, copy, room };
}

test('a portable copy follows each signed performance through relisting, resale and overdubs', async () => {
  const { time, s, a, b, copy, room } = fixture();
  const pressed = await copy();
  assert.equal(pressed.receipts.length, 1);
  assert.equal((await openEdition(pressed, s.authority)).r.title, 'Afterglow');
  await assert.rejects(openEdition(pressed, a.actor));
  a.act('join');
  b.act('join');
  a.perform(time, 1, 40);
  const pass = a.act('finish', { mode: 1 }, 1);
  assert.equal((await copy()).links.assist, pass.receipt);
  b.perform(time, 1, 32);
  const out = b.act('buy', { played: true, expected: 8600 }, 1);
  const buyer = { actor: b.actor };
  assert.ok(confirmedPurchase(buyer, out.record, out.receipt));
  assert.equal(confirmedPurchase(buyer, out.record, pass.receipt), false);
  assert.equal(confirmedPurchase({ actor: a.actor }, out.record, out.receipt), false);
  assert.equal(confirmedPurchase(buyer, pass.record, pass.receipt), false);
  assert.equal(confirmedPurchase(buyer, out.record, null), false);
  const duet = await copy();
  assert.equal(duet.links.lead, out.receipt);
  assert.equal(duet.links.backing, pass.receipt);
  const first = await openEdition(duet);
  assert.equal(first.inputs, 36);
  assert.deepEqual(first.voices, { lead: 16, backing: 20 });
  assert.equal(first.r.lead.player, b.actor);
  assert.equal(first.r.backing.player, a.actor);
  assert.deepEqual(await purchasedDuet(room, out.record), first.story);
  assert.equal(
    await purchasedDuet(room, { ...out.record, sale: { ...out.record.sale, price: 64 } }),
    null,
  );
  b.act('list', { ask: 10000, minimum: 6400 }, 1);
  assert.deepEqual(await purchasedDuet(room, b.record(1)), first.story);
  a.act('buy', { played: false, expected: 10000 }, 1);
  assert.equal(await purchasedDuet(room, a.record(1)), null);
  a.act('withdrawToken', {}, 1);
  a.act('depositToken', {}, 1);
  const carried = await openEdition(await copy());
  assert.deepEqual(carried.voices, first.voices);
  assert.deepEqual(carried.r.lead, first.r.lead);
  a.perform(time, 1, 13);
  const newTake = a.act('finish', { mode: 2 }, 1);
  assert.equal(await purchasedDuet(room, newTake.record), null);
  const changed = await copy();
  assert.equal(changed.links.lead, newTake.receipt);
  assert.equal(changed.links.backing, out.receipt);
  const overdub = await openEdition(changed);
  assert.equal(overdub.r.lead.points, 13);
  assert.equal(overdub.r.backing.points, 32);
  assert.equal(overdub.r.mint, first.r.mint);
  assert.deepEqual(overdub.r.prices, first.r.prices);
  assert.equal((await openEdition(duet)).r.lead.points, 32);
  const event = s.state().history.find((item) => item.id === out.receipt);
  const history = { state: s.state() };
  assert.deepEqual(purchasedDuets({ ...history, actor: b.actor }), [event]);
  assert.deepEqual(contributions({ ...history, actor: a.actor }), [event]);
  // The next owner paid the ask and later overdubbed. Neither action is a duet sale.
  assert.deepEqual(purchasedDuets({ ...history, actor: a.actor }), []);
  assert.deepEqual(contributions({ ...history, actor: b.actor }), []);
  assert.equal(confirmedPurchase(buyer, b.record(1), out.receipt), false);
  const prior = await saleEdition(room, event);
  assert.deepEqual(prior.edition, duet);
  assert.equal(prior.record.backing.points, 40);
  assert.equal(prior.record.lead.points, 32);
  assert.equal(prior.record.sale.reward, 100);
  await assert.rejects(saleEdition(room, { ...event, sale: { ...event.sale, reward: 199 } }));
  await assert.rejects(saleEdition(room, { ...event, id: pass.receipt }));
  await assert.rejects(
    saleEdition(room, { ...event, recording: { ...event.recording, backing: out.receipt } }),
  );
});

test('a substituted voice or omitted signed tap is rejected even with a new store seal', async () => {
  const { time, storage, a, b, copy } = fixture();
  a.act('join');
  b.act('join');
  a.perform(time, 1, 40);
  a.act('finish', { mode: 1 }, 1);
  b.perform(time, 1, 32);
  b.act('buy', { played: true, expected: 8600 }, 1);
  const data = await copy();
  const wrong = structuredClone(data);
  wrong.links.lead = wrong.links.backing;
  await assert.rejects(openEdition(wrong));
  const bad = structuredClone(data);
  const id = bad.links.lead;
  const i = bad.receipts.findIndex((r) => r.signature === id);
  bad.receipts[i].payload.taps.pop();
  const updated = (bad.receipts[i] = seal(
    storage.operator,
    'bta.receipt.v1',
    bad.receipts[i].payload,
  ));
  bad.links.latest = bad.links.lead = updated.signature;
  await assert.rejects(openEdition(bad), /Receipt verification failed/);
});

test('the offline player checks the original payment, not only the current owner or final signature', async () => {
  const { time, storage, a, b, copy } = fixture();
  a.act('join');
  b.act('join');
  a.perform(time, 1, 40);
  a.act('finish', { mode: 1 }, 1);
  b.perform(time, 1, 32);
  b.act('buy', { played: true, expected: 8600 }, 1);
  const clean = await copy();
  const change = async (mutate) => {
    const data = structuredClone(clean);
    const index = data.receipts.findIndex((r) => r.signature === data.links.lead);
    const payload = data.receipts[index].payload;
    mutate(payload);
    const next = (data.receipts[index] = seal(storage.operator, 'bta.receipt.v1', payload));
    data.links.lead = data.links.latest = next.signature;
    await assert.rejects(openEdition(data), /sale do not agree|verification failed/);
  };
  await change((p) => {
    p.snapshot.marketAfter = p.snapshot.marketBefore;
  });
  await change((p) => {
    p.snapshot.recordAfter = p.snapshot.recordBefore;
  });
  await change((p) => {
    const bytes = Buffer.from(p.snapshot.recordAfter, 'base64');
    // The final two account bytes are the buyer score and the assist score.
    bytes[bytes.length - 2] ^= 1;
    p.snapshot.recordAfter = bytes.toString('base64');
  });
  const full = await openEdition(clean);
  assert.equal(full.story.first.player, a.actor);
  assert.equal(full.story.sale.buyer, b.actor);
  assert.equal(full.story.quote.helper, 100);
});
