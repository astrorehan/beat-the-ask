import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replayTarget, raceSummary } from '../web/arcade-race.js';
import { STOCK } from '../server/ledger.mjs';
import { price } from '../shared/rules.js';
import { arcadePacket, restoreTake, handoffPrice } from '../web/arcade-file.js';
import { insertMusic, readPacket, readMusic } from '../web/sleeve-file.js';

test('an arcade rematch starts at the same offer and keeps the helper’s notes', () => {
  const original = { ask: 12800, minimum: 6400, assist: { points: 0 } };
  const first = Array.from({ length: 32 }, (_, i) => (i < 20 ? 91 : 0));
  const second = Array.from({ length: 32 }, (_, i) => (i % 2 ? 0 : 91));
  const take = { id: 3, record: { assist: { points: 40, notes: first }, run: { notes: second } } };
  const before = structuredClone(take);
  const target = replayTarget(take, original);
  assert.deepEqual(target.base.assist, take.record.assist);
  assert.deepEqual(original.assist, { points: 0 });
  assert.deepEqual(
    [target.takeId, target.label, target.prices.length, target.goal],
    [3, 'Beat 86 cr', 33, 8600],
  );
  assert.deepEqual(
    [0, 8, 16, 24, 32].map((i) => target.prices[i]),
    [10800, 10250, 9700, 9150, 8600],
  );
  assert.equal(raceSummary(target, 8600).title, 'Price matched');
  assert.equal(raceSummary(target, 8200).title, 'You win!');
  assert.equal(raceSummary(target, 8625).detail, 'Take #3 · 86 cr. You finished 0.25 cr higher.');
  assert.equal(raceSummary(target, 6400).detail, 'Take #3 · 86 cr. You finished 22 cr lower.');
  assert.deepEqual(take, before);
});

test('every arcade record, grade and assist uses the same offer curve as the shop', () => {
  for (const [title, , , ask, minimum] of STOCK) {
    const original = { title, ask: ask * 100, minimum: minimum * 100 };
    for (const assistance of [0, 1, 39, 40, 64]) {
      for (let points = 0; points <= 64; points++) {
        const notes = Array(32).fill(0);
        notes.fill(91, 0, Math.floor(points / 2));
        if (points % 2) notes[Math.floor(points / 2)] = 15;
        const entry = { id: 1, record: { assist: { points: assistance }, run: { notes } } };
        const { prices, goal, label } = replayTarget(entry, original);
        assert.equal(prices[0], price(original.ask, original.minimum, assistance).publicPrice);
        assert.equal(goal, price(original.ask, original.minimum, assistance, points).total);
        assert.ok(goal >= original.minimum);
        assert.equal(label.startsWith('Match '), points === 64);
        assert.ok(prices.every((value, index) => !index || value <= prices[index - 1]));
      }
    }
  }
});

const catalog = [
  {
    title: 'Afterglow',
    cut: '1234abcd',
    ask: 12800,
    minimum: 6400,
    assist: { points: 0, notes: [], player: null },
  },
];
const helper = Array(32).fill(0).fill(91, 0, 20);
const notes = Array(32).fill(0).fill(91, 0, 16);
const packet = { format: 'bta.arcade.v1', cut: catalog[0].cut, turn: 2, notes, helper };

test('a portable arcade PNG restores offers from notes, without claiming a signed purchase', () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  );
  for (const turn of [0, 1, 2]) {
    const data = { ...packet, turn, helper: turn === 2 ? helper : null };
    const file = insertMusic(png, data);
    assert.throws(() => readMusic(file), /practice take/);
    const read = readPacket(file);
    const entry = restoreTake(read, catalog);
    assert.equal(entry.imported, true);
    if (turn === 1) assert.equal(handoffPrice(entry.record), 11200);
    assert.deepEqual(arcadePacket(entry), data);
    assert.equal(entry.record.run.points, 32);
    assert.equal(entry.record.assist.points, turn === 2 ? 40 : 0);
    assert.equal(entry.record.run.player, turn === 2 ? 'second' : 'first');
    assert.equal(entry.record.lead, entry.record.run);
    assert.equal(entry.record.backing, entry.record.assist);
    assert.equal(replayTarget(entry, catalog[0]).goal, turn === 2 ? 8600 : 9600);
    read.notes.fill(0);
    assert.deepEqual(entry.record.run.notes, notes);
    assert.equal(catalog[0].run, undefined);
  }
});

test('arcade imports reject alternate terms, invalid grades, missing helpers and signed sleeves', () => {
  for (const delta of [
    { format: 'bta.png.v1' },
    { format: 'bta.arcade.v2' },
    { cut: 'unknown' },
    { turn: 3 },
    { turn: '2' },
    { turn: 0 },
    { turn: 1 },
    { helper: null },
    { helper: Array(32).fill(0) },
    { title: 'Fake title' },
    { total: 1 },
    { points: 64 },
    { notes: [91] },
    { notes: [...notes, 91] },
    { notes: Array(32).fill(0) },
    { notes: new Array(32) },
    { notes: null },
    ...[-1, 182, 2.5, NaN, '1', true, null, {}, [91]].map((bad) => ({
      notes: [bad, ...notes.slice(1)],
    })),
  ])
    assert.throws(() => restoreTake({ ...packet, ...delta }, catalog));
  assert.equal(
    restoreTake({ ...packet, notes: [1, 181, ...notes.slice(2)] }, catalog).record.run.points,
    30,
  );
});
