import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEAT, COUNT_IN, HOLD, IDLE, LENGTH, runUntil, encodeStrike } from '../shared/rules.js';
import { Take, nearest, hasAttempt, rehearsal, receiptPrice, controlForKey } from '../web/take.js';
import { offerView, resultQuote } from '../web/offer.js';

const record = () => ({
  ask: 12800,
  minimum: 6400,
  owner: 'seller',
  assist: { player: null, points: 0 },
  lanes: Array.from({ length: 32 }, (_, i) => i % 4),
  run: { player: 'artist', attempted: 0, points: 0, notes: Array(32).fill(0), startsAt: COUNT_IN },
});
const note = (r, i, code) => {
  const notes = r.notes.slice();
  notes[i] = code;
  return { ...r, notes, attempted: (r.attempted | (1 << i)) >>> 0 };
};

test('keyboard and note selection reject unrelated keys and both half-beat boundaries', () => {
  assert.equal(controlForKey({ key: 'F' }), 1);
  assert.equal(controlForKey({ key: 'j', ctrlKey: true }), -1);
  assert.equal(controlForKey({ key: 'z', code: 'KeyK' }), 3);
  assert.equal(controlForKey({ key: 'å' }), -1);
  assert.equal(nearest(-251), -1);
  assert.equal(nearest(-249), 0);
  assert.equal(nearest(250), -1);
  assert.equal(nearest(251), 1);
  assert.equal(nearest(31 * BEAT + 249), 31);
  assert.equal(nearest(31 * BEAT + 250), -1);
  assert.equal(nearest(8 * BEAT, 8), -1);
  assert.equal(encodeStrike(-180, true), 1);
  assert.equal(encodeStrike(181, true), 0);
  assert.equal(encodeStrike(0, false), 0);
});
test('duplicate, missing, delayed, stale and out-of-order acknowledgements are reconciled once', () => {
  const r = record(),
    take = new Take(r);
  assert.equal(runUntil(r.run), IDLE);
  take.pending.add(0);
  assert.equal(take.acceptsIndex(-10), -1);
  assert.deepEqual(take.misses(880), [1]);
  assert.equal(take.status().done, 1);
  const first = note(r.run, 0, 91),
    both = note(first, 1, 40);
  assert.deepEqual(take.merge({ ...first, player: 'other' }), []);
  assert.deepEqual(take.merge({ ...first, startsAt: 123 }), []);
  const delta = take.merge(both);
  assert.equal(runUntil(both), COUNT_IN + LENGTH + HOLD);
  assert.deepEqual(
    delta.map((n) => [n.index, n.grade]),
    [
      [0, 2],
      [1, 1],
    ],
  );
  assert.deepEqual(take.merge(first), []);
  assert.deepEqual(take.merge(both), []);
  assert.deepEqual(take.misses(990), []);
  assert.equal(take.pending.size, 0);
  assert.equal(take.acceptsIndex(1), -1);
  assert.equal(take.status().combo, 2);
  assert.equal(take.status().signed, 2);
  assert.equal(take.status().missed, 0);
  assert.equal(take.status().points, 3);
  const top = note(both, 31, 90);
  assert.equal(take.merge(top)[0].index, 31);
  assert.equal(top.attempted, 2147483651);
  assert.equal(hasAttempt(take.run, 31), true);
  assert.deepEqual(take.merge(both), []);
  assert.equal(take.misses(LENGTH).length, 29);
  assert.equal(take.status().done, 32);
  assert.equal(take.status().combo, 1);
  assert.equal(take.status().best, 2);
});
test('8-note rehearsal is independent of the live listing and cannot alter a receipt', () => {
  const r = record();
  const take = new Take(rehearsal(r, 1000, 'listener'), { practice: true });
  assert.equal(take.start, 1000 + COUNT_IN);
  assert.equal(take.duration, 4000);
  for (let i = 0; i < 8; i++) take.localStrike(i, r.lanes[i], i * 500 - 30);
  assert.equal(take.status().perfect, 8);
  assert.equal(take.status().points, 16);
  assert.deepEqual(take.tapTransactions, []);
  assert.equal(take.acceptsIndex(8 * BEAT), -1);
  assert.equal(r.run.attempted, 0);
  assert.equal(new Take(r, { watch: true }).acceptsIndex(20), -1);
});
test('a repeated tap event, stale reply or state refresh cannot add a timing sample', () => {
  const r = record();
  const take = new Take(r);
  const first = note(r.run, 0, 0);
  const both = note(first, 1, 91);
  const tx = { signature: 'first', runtimeMs: 0.25 };
  take.merge(first, tx);
  take.merge(first, tx);
  take.merge(r.run, { signature: 'stale' });
  take.merge({ ...both, startsAt: 0 }, { signature: 'other turn' });
  assert.deepEqual(take.tapTransactions, [tx]);
  assert.equal(take.latestTap, tx);
  take.merge(both);
  assert.equal(take.status().signed, 2);
  assert.equal(take.latestTap, undefined);
  assert.deepEqual(take.tapTransactions, [tx]);
});
test('pass, private price and helper credit are distinct, including self-assist and short wallets', () => {
  const r = record();
  r.assist = { player: 'first', points: 40 };
  r.run.points = 32;
  const room = { player: { balance: 8599 } };
  assert.equal(receiptPrice(r).total, 8600);
  assert.equal(resultQuote(room, r).affordable, false);
  assert.equal(resultQuote(room, r).canPass, false);
  assert.equal(receiptPrice(r).helper, 100);
  r.run.player = 'first';
  assert.equal(receiptPrice(r).total, 8600);
  assert.equal(receiptPrice(r).helper, 0);
  r.run.points = 42;
  assert.equal(resultQuote(room, r).canPass, true);
  assert.equal(resultQuote(room, r).forward, 100);
  assert.equal(resultQuote(room, r).affordable, true);

  // The public offer is recomputed against the seller's terms. The
  // stronger performance replaces the helper and only adds 4 credits.
  const ticket = () =>
    offerView(
      { ...room, state: { operator: 'seller' }, now: () => 0 },
      { ...r, serial: 1, title: 'Afterglow', artist: 'seller', asset: 2, artwork: 0, mix: 0 },
      {},
    );
  r.run.points = 48;
  r.run.notes.fill(91, 0, 24);
  const q = resultQuote(room, r);
  assert.deepEqual([q.total, q.publicPrice, q.next, q.forward], [7500, 10800, 10400, 400]);
  assert.match(ticket(), /improve your own score.*108 → 104 cr/);
  r.run.player = 'different';
  assert.match(ticket(), /replace the current helper.*108 → 104 cr/);
  assert.match(ticket(), /Pass it on · −4 cr/);
  r.run.points = 40;
  r.run.notes.fill(0, 20);
  assert.doesNotMatch(ticket(), /pass-take/);
  assert.match(ticket(), /Beat 40\/64/);
});

test('practice advice follows the local median and never adjusts a paid timing window', () => {
  const sample = (offsets, wrong = false) => {
    const r = record();
    const take = new Take(rehearsal(r, 0, 'practice'), { practice: true });
    offsets.forEach((delta, i) =>
      take.localStrike(i, (r.lanes[i] + Number(wrong)) % 4, i * BEAT + delta),
    );
    return take.practiceReport();
  };
  assert.match(sample([]).advice, /four/);
  assert.match(sample([100, 110, 120, 206, -50]).advice, /110 ms late/);
  assert.match(sample([-102, -122, 8, -140]).advice, /112 ms early/);
  assert.match(sample([-110, -110]).advice, /shape/);
  assert.match(sample([10, 40, 90, -10], true).advice, /Match/);
  assert.match(sample(Array(8).fill(0)).advice, /perfect/);
  assert.equal(sample([240, 160, 20, 0]).done, 3);
  assert.throws(() => new Take(record()).practiceReport());
  assert.equal(encodeStrike(181, true), 0);
});
test('the eight practice keys explain which input missed without adding anything to a signed recording', () => {
  const r = record();
  const take = new Take(rehearsal(r, 0, 'practice'), { practice: true });
  take.localStrike(0, 0, -200);
  take.localStrike(1, 1, BEAT + 230);
  take.localStrike(2, 3, BEAT * 2);
  take.localStrike(3, 3, BEAT * 3 + 140);
  take.localStrike(4, 0, BEAT * 4 - 80);
  take.misses(4000);
  const { done, checks } = take.practiceReport();
  assert.equal(done, 2);
  assert.deepEqual(
    checks.map((c) => c.grade),
    [0, 0, 0, 1, 2, 0, 0, 0],
  );
  assert.deepEqual(
    checks.map((c) => c.hint),
    ['Too early', 'Too late', 'Wrong key', '', '', '', '', ''],
  );
  assert.deepEqual(
    checks.map((c) => c.lane),
    r.lanes.slice(0, 8),
  );
  assert.equal(Object.hasOwn(take.run, 'inputHints'), false);
  assert.equal(r.run.attempted, 0);
  const watch = new Take(r, { watch: true });
  assert.equal(watch.missHint(0), '');
});
