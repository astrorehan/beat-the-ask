import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { price, pointsOf } from '../shared/rules.js';
import { openEdition } from '../web/edition.js';
import { challengeFor, challengeResult } from '../web/story.js';
import { offerHistory } from '../web/race-replay.js';
import { newChallenge, readChallenge } from '../web/challenge.js';

const example = JSON.parse(readFileSync(new URL('../assets/afterglow.json', import.meta.url)));
const checked = await openEdition(example);
const notes = Array(32).fill(0).fill(91, 0, 20);

test('the offer replay starts with the shared cut and prices every beat for both rivals', () => {
  const { story, r } = checked;
  const buyer = challengeFor(story, r);
  const friend = challengeFor(story, r, notes);
  const yourTake = Array.from({ length: 32 }, (_, i) => [0, 91, 32, 91][i % 4]);
  const before = JSON.stringify([story, buyer, friend, yourTake]);
  for (const target of [buyer, friend]) {
    const row = offerHistory(story, target, yourTake);
    assert.equal(row.length, 33);
    assert.deepEqual(row[0], { you: 10800, rival: 10800, grade: null });
    let total = 0;
    for (let i = 1; i <= 32; i++) {
      const grade = [0, 2, 1, 2][(i - 1) % 4];
      total += grade;
      const quote = challengeResult(story, total, target);
      assert.deepEqual(row[i], { you: quote.offer, rival: target.prices[i], grade });
    }
    assert.equal(row.at(-1).rival, target.goal);
    assert.equal(row.at(-1).you, 8050);
  }
  assert.equal(JSON.stringify([story, buyer, friend, yourTake]), before);
});

test('a saved challenge reconstructs the full price trail without rewriting the purchase', () => {
  const { story, r } = checked;
  const before = JSON.stringify(example);
  const buyer = challengeFor(story, r);
  const { payload, race } = newChallenge(example, checked, notes);
  assert.deepEqual(Object.keys(payload), ['format', 'mint', 'sale', 'notes']);
  const roundTrip = readChallenge(example, checked, JSON.parse(JSON.stringify(payload)));
  assert.deepEqual(roundTrip, race);
  assert.equal(race.rival, 'Friend');
  assert.equal(race.points, 40);
  assert.equal(race.goal, 8050);
  assert.equal(race.label, 'Beat 80.50 cr');
  assert.equal(race.prices.length, 33);
  assert.equal(race.prices[0], 10800);
  assert.equal(race.prices[16], 8600);
  assert.equal(race.prices[32], 8050);
  assert.equal(challengeResult(story, 32, race).difference, -550);
  assert.equal(challengeResult(story, 40, race).verdict, 'You matched the challenge.');
  assert.equal(challengeResult(story, 64, race).difference, 1650);
  assert.equal(challengeResult(story, 40, buyer).difference, 550);
  assert.equal(buyer.goal, 8600);
  assert.equal(story.quote.total, 8600);
  assert.equal(JSON.stringify(example), before);
  payload.notes[0] = 0;
  assert.equal(race.notes[0], 91);
  assert.equal(notes[0], 91);
});
test('an unsigned reply has no control over price, identity or receipt verification', () => {
  const { payload } = newChallenge(example, checked, notes);
  const read = (value) => readChallenge(example, checked, value);
  for (const value of [
    null,
    [],
    {},
    { ...payload, mint: example.source.operator },
    { ...payload, sale: example.links.backing },
    { ...payload, sale: undefined },
    { ...payload, author: 'buyer' },
    { ...payload, points: 64 },
    { ...payload, goal: 1 },
    { ...payload, format: 'bta.listening-copy.v1' },
    { ...payload, label: '<img>' },
    { ...payload, prices: [1, 0] },
    { ...payload, notes: notes.slice(1) },
    { ...payload, notes: [...notes, 1] },
    { ...payload, notes: notes.join('') },
    { ...payload, notes: Array(32).fill(0) },
    ...[-1, 182, 13.5, NaN, true, null, '', '91', {}, []].map((value) => ({
      ...payload,
      notes: [value, ...notes.slice(1)],
    })),
  ])
    assert.throws(() => read(value), /Invalid practice take/);
  assert.throws(() => readChallenge(example, { ...checked, story: null }, payload), /practice take/);
  const changed = read({ ...payload, notes: Array(32).fill(91) });
  assert.equal(changed.label, 'Match 64 cr');
  assert.equal(changed.points, 64);
  assert.equal(checked.signatures, 158);
  assert.equal(checked.story.quote.total, 8600);
});
test('practice replies score every valid 2 ms timing code exactly like the stage', () => {
  for (let i = 1; i <= 181; i++) {
    const codes = Array.from({ length: 32 }, (_, j) => (i + j) % 182);
    const { race } = newChallenge(example, checked, codes);
    let points = 0;
    for (const [beat, code] of codes.entries()) {
      points += pointsOf(code);
      assert.equal(race.prices[beat + 1], price(12800, 6400, 40, points).total);
    }
    assert.equal(race.points, points);
  }
});
