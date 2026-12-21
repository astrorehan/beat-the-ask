import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oneMoreBeat } from '../shared/coach.js';
import { price, review } from '../shared/rules.js';
import { rememberRound, scoreKey } from '../web/personal.js';
import { clip, coachPanel, comparisonMixes } from '../web/coach.js';

const group = { mode: 'shop', actor: 'first', operator: 'operator' };
function record(points = 32, startsAt = 100) {
  return {
    ask: 12800,
    minimum: 6400,
    serial: 1,
    mint: 'sample',
    mix: 0,
    asset: 2,
    lanes: Array.from({ length: 32 }, (_, i) => i % 4),
    assist: { points: 40, notes: Array(20).fill(91).concat(Array(12).fill(0)) },
    run: {
      points,
      startsAt,
      notes: Array.from({ length: 32 }, (_, i) =>
        i < Math.floor(points / 2) ? 91 : i === Math.floor(points / 2) && points % 2 ? 140 : 0,
      ),
    },
  };
}
function fakeStore() {
  let data = null;
  return {
    getItem: () => data,
    setItem: (key, value) => {
      data = value;
    },
  };
}

test('after a 40 + 32 duet a single changed miss is worth 1.37 credits, with no note or offer mutation', () => {
  const r = record();
  const before = structuredClone(r);
  const s = oneMoreBeat(r, { goal: 8600 });
  assert.deepEqual([s.beat, s.key, s.grade, s.issue, s.improved], [17, 'D', 0, 'Miss', 34]);
  assert.deepEqual([s.total, s.projected, s.saving, s.result], [8600, 8463, 137, 'beat']);
  assert.equal(oneMoreBeat(r, { goal: 8463 }).result, 'tie');
  assert.equal(oneMoreBeat(r, { goal: 8462 }).result, null);
  assert.equal(oneMoreBeat(r, { goal: 8601 }).result, null);
  assert.deepEqual(r, before);
  assert.equal(review(s.notes).points, 34);
  assert.equal(s.notes.filter((v, i) => r.run.notes[i] !== v).length, 1);
  const passed = oneMoreBeat(r, { passing: true });
  assert.equal(passed.projected, 11100);
  assert.equal(passed.saving, 100);
  const saved = oneMoreBeat({ ...r, ask: 0, minimum: 0 });
  assert.equal(saved.saving, null);
  assert.equal(saved.projected, null);
});

test('a silent turn keeps the helper on the same instrument when comparing one corrected beat', () => {
  const r = record(0);
  r.assist.player = 'first';
  r.run.player = 'second';
  const original = structuredClone(r);
  for (const passing of [false, true]) {
    const suggestion = oneMoreBeat(r, { passing });
    const [before, after] = comparisonMixes(r, { suggestion, passing });
    const voice = passing ? 'backing' : 'lead';
    assert.deepEqual(before[voice], r.run.notes);
    assert.deepEqual(after[voice], suggestion.notes);
    assert.deepEqual(before, { ...after, [voice]: r.run.notes });
    if (!passing) assert.deepEqual(before.backing, r.assist.notes);
  }
  assert.deepEqual(r, original);
});

test('advice chooses a valid four-beat window and the exact integer saving across 4,225 score pairs', () => {
  for (let points = 0; points <= 64; points++)
    for (let partner = 0; partner <= 64; partner++) {
      const r = record(points);
      r.assist.points = partner;
      const tip = oneMoreBeat(r);
      if (points === 64) {
        assert.equal(tip, null);
        continue;
      }
      assert.equal(tip.points, points);
      assert.ok(
        tip.start >= 0 && tip.start <= 28 && tip.start < tip.beat && tip.start + 4 >= tip.beat,
      );
      assert.equal(tip.total, price(r.ask, r.minimum, partner, points).total);
      assert.equal(tip.projected, price(r.ask, r.minimum, partner, Math.min(64, points + 2)).total);
      assert.equal(tip.saving, tip.total - tip.projected);
    }
  const late = record(63);
  assert.equal(oneMoreBeat(late).issue, 'Late');
  late.run.notes[31] = 1;
  assert.equal(oneMoreBeat(late).issue, 'Early');
  const pcm = {
    sampleRate: 100,
    left: Float32Array.from({ length: 1600 }, (_, i) => i),
    right: new Float32Array(1600),
  };
  const end = clip(pcm, 28);
  assert.equal(end.left.length, 200);
  assert.equal(end.left.at(-1), 1599);
});

test('a remembered best is isolated by guest, shop, goal, backing, price and chart, and deduplicates a resumed offer', () => {
  const db = fakeStore();
  const a = record();
  const save = (r, scope = group) => rememberRound(r, scope, db);
  assert.deepEqual(save(a), { previous: null, best: 32, improved: false });
  assert.deepEqual(save(record(54, 200)), { previous: 32, best: 54, improved: true });
  assert.deepEqual(save(record(54, 200)), { previous: 32, best: 54, improved: true });
  assert.deepEqual(save(record(18, 300)), { previous: 54, best: 54, improved: false });
  assert.equal(save(a, { ...group, actor: 'second' }).previous, null);
  assert.equal(save(a, { ...group, operator: 'elsewhere' }).previous, null);
  assert.equal(save(a, { ...group, mode: 'arcade-1' }).previous, null);
  assert.equal(save(a, { ...group, goal: 8670 }).previous, null);
  assert.equal(save({ ...a, minimum: 6300 }).previous, null);
  assert.equal(save({ ...a, lanes: a.lanes.toReversed() }).previous, null);
  const arcade = { ...a, mint: undefined };
  const cut = { ...arcade, sharedCut: 'custom-1' };
  assert.notEqual(scoreKey(arcade, group), scoreKey(cut, group));
  assert.notEqual(scoreKey({ ...cut, sharedCut: 'custom-2' }, group), scoreKey(cut, group));
  assert.equal(
    save({ ...a, assist: { ...a.assist, notes: a.assist.notes.toReversed() } }).previous,
    null,
  );
  assert.equal(save(record(19, 400)).previous, 18);
  assert.equal(db.getItem().includes('operator'), false);
  assert.equal(db.getItem().includes('notes'), false);
  for (let i = 0; i < 72; i++) save({ ...a, serial: i + 3 });
  assert.equal(JSON.parse(db.getItem()).length, 64);
  assert.equal(save(a).previous, null);
  assert.equal(scoreKey(a, group), scoreKey(record(64), group));
  assert.doesNotThrow(() => save(record(41, 500)));
});

test('blocked or malformed local storage does not prevent play or invent a perfect improvement', () => {
  const blocked = {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  };
  const r = { ...record(64), mint: 'temporary' };
  const personal = rememberRound(r, group, blocked);
  const html = coachPanel(r, { personal, suggestion: oneMoreBeat(r) });
  assert.match(html, /Every beat perfect/);
  assert.doesNotMatch(html, /one-beat/);
  assert.equal(rememberRound({ ...record(38, 201), mint: 'temporary' }, group, blocked).previous, 64);
  const invalid = fakeStore();
  invalid.setItem('', JSON.stringify([{ key: scoreKey(r, group), best: '<script>' }]));
  assert.deepEqual(rememberRound(r, group, invalid), { previous: null, best: 64, improved: false });
});
