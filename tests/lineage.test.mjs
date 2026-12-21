import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shop } from '../server/shop.mjs';
import { Storage } from '../server/storage.mjs';
import { customer, fakeClock, single } from './customer.mjs';
import { storyPage } from '../web/lineage.js';
import { collectEdition, openEdition } from '../web/edition.js';

function scenario() {
  const storage = new Storage();
  storage.retainMemory = true;
  const time = fakeClock();
  const restore = () => new Shop({ storage, stock: single, now: () => time.ms });
  const shop = restore();
  const a = customer(shop),
    b = customer(shop);
  for (const user of [a, b]) user.act('join');
  a.perform(time, 1, 40);
  a.act('finish', { mode: 1 }, 1);
  b.perform(time, 1, 32);
  b.act('buy', { played: true, expected: 8600 }, 1);
  const room = {
    get state() {
      return shop.state();
    },
    receipt: (id) => storage.receipt(id),
  };
  return { a, b, room, time, shop, restore };
}

test('signed record history retains each audible version after the feed rolls over and the shop restarts', async () => {
  const { a, b, room, time, shop, restore } = scenario();
  const sold = b.record(1);
  b.act('withdrawToken', {}, 1);
  b.act('sendToken', { recipient: a.actor }, 1);
  a.act('depositToken', {}, 1);
  a.act('list', { ask: 12000, minimum: 5600 }, 1);
  b.act('buy', { played: false, expected: 12000 }, 1);
  b.perform(time, 1, 21);
  b.act('finish', { mode: 2 }, 1);
  b.act('gift', { recipient: a.actor }, 1);
  const r = a.record(1);
  for (let i = 0; i < 65; i++) {
    a.act('start', {}, 1);
    a.act('finish', { mode: 0 }, 1);
  }
  assert.equal(shop.history.length, 64);
  assert.equal(
    shop.history.some((ev) => ev.action === 'buy'),
    false,
  );
  assert.deepEqual(a.record(1).story, r.story);
  const recovered = restore().state().records[0];
  assert.deepEqual(recovered.story, r.story);
  assert.deepEqual(recovered.story, {
    id: r.proof.latest,
    count: 10,
    moves: 4,
    wallets: 1,
    partial: false,
  });
  const p = await storyPage(room, recovered);
  assert.deepEqual(
    p.rows.map((row) => row.kind),
    ['gift', 'cut', 'buy', 'list', 'depositToken', 'sendToken'],
  );
  assert.equal(p.rows.at(-1).recipient, a.actor);
  assert.equal(p.rows[2].changed, false);
  assert.equal(p.rows[2].record.sale.price, 12000);
  const q = await storyPage(room, recovered, p.next);
  assert.deepEqual(
    q.rows.map((row) => row.kind),
    ['withdrawToken', 'buy', 'pass', 'press_archive'],
  );
  assert.equal(q.next, null);
  const atSale = await openEdition(await collectEdition(room, q.rows[1].record));
  assert.equal(atSale.story.sale.price, 8600);
  assert.deepEqual(atSale.r.lead, sold.lead);
  assert.deepEqual(atSale.r.backing, sold.backing);
  assert.equal((await openEdition(await collectEdition(room, q.rows[2].record))).r.assist.points, 40);
  assert.equal((await openEdition(await collectEdition(room, p.rows[1].record))).r.lead.points, 21);
});

test('a swapped mint, doctored count or damaged signed link fails closed', async () => {
  const { room, a } = scenario();
  const r = a.record(1);
  await assert.rejects(storyPage(room, { ...r, mint: a.actor }));
  await assert.rejects(storyPage(room, { ...r, story: { ...r.story, moves: 3 } }));
  const envelope = structuredClone(room.receipt(r.story.id));
  envelope.payload.lineage.previous.latest = r.proof.press;
  await assert.rejects(storyPage({ ...room, receipt: () => envelope }, r));
  assert.equal(await storyPage(room, r, undefined, () => false), null);
});
