import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mixOffers } from '../showroom/listen.js';
import { retake } from '../showroom/beat.js';
import { priceTrail } from '../web/sale.js';
import { compareTakes, recordings } from '../scripts/compare.mjs';
import { comparePair, salesSummary } from '../web/comparison.js';

test('64 matching key choices, one grade change, and a quarter-credit price difference', async () => {
  const { first, second, change } = await compareTakes();
  assert.equal(change.role, 'finish');
  assert.equal(change.first.beat, 16);
  assert.equal(change.first.points, 1);
  assert.ok(change.first.offset > 90 && change.first.offset <= 180);
  assert.equal(change.second.points, 2);
  assert.ok(Math.abs(change.second.offset) <= 90);
  assert.equal(first.signatures + second.signatures, 316);
  assert.equal(first.r.backing.points, 39);
  assert.equal(second.r.backing.points, 40);
  assert.equal(first.r.lead.points, 32);
  assert.equal(second.r.lead.points, 32);
  const amount = (take) => {
    const { publicPrice, total, seller, helper } = take.story.quote;
    assert.equal(total, seller + helper);
    return [publicPrice, total, seller, helper];
  };
  assert.deepEqual(amount(first), [10850, 8625, 8528, 97]);
  assert.deepEqual(amount(second), [10800, 8600, 8500, 100]);
});

test('the in-browser comparison pins each input and computes the displayed prices', async () => {
  const raw = recordings();
  const check = await comparePair(raw);
  const summary = salesSummary(check);
  assert.equal(summary.beat, 16);
  const original = structuredClone(summary);
  for (const sale of [summary.first, summary.second]) {
    const test = retake(summary, sale.offset);
    assert.deepEqual(
      [test.score, test.publicPrice, test.total, test.seller, test.helper],
      [sale.score, sale.offer, sale.total, sale.seller, sale.helper],
    );
  }
  // Use every selectable millisecond, including both edges of each window.
  for (let ms = -250; ms <= 250; ms++) {
    const hit = retake(summary, ms);
    const grade = Math.abs(ms) <= 90 ? 2 : Math.abs(ms) <= 180 ? 1 : 0;
    assert.equal(hit.grade, grade);
    assert.equal(hit.score, 38 + grade);
    assert.equal(hit.total, 8650 - 25 * grade);
    assert.equal(hit.publicPrice, 10900 - 50 * grade);
    assert.equal(hit.difference, 25 * (grade - 1));
    assert.equal(hit.helper, [95, 97, 100][grade]);
    assert.equal(hit.seller + hit.helper, hit.total);
  }
  assert.deepEqual(retake(summary, null), retake(summary, 250));
  assert.deepEqual(summary, original, 'Practice must not edit a signed recording');
  assert.deepEqual([summary.first.offset, summary.second.offset], [166, -45]);
  assert.deepEqual([summary.first.offer, summary.second.offer], [10850, 10800]);
  assert.equal(summary.lanes.length, 32);
  const paths = mixOffers(summary);
  for (const part of ['pass', 'b']) {
    assert.deepEqual(
      paths[part],
      priceTrail(check.second.story, part === 'pass').map((beat) => beat.amount),
    );
    assert.equal(paths[part].length, 33);
  }
  assert.deepEqual(
    [paths.pass[0], paths.pass.at(-1), paths.b[0], paths.b.at(-1)],
    [12800, 8800, 10800, 8600],
  );
  assert.deepEqual([summary.first.total, summary.second.total], [8625, 8600]);
  await assert.rejects(comparePair({ first: raw.second, second: raw.first }), /published takes/);
  await assert.rejects(comparePair({ ...raw, second: raw.second.slice(1) }), /published takes/);
  await assert.rejects(comparePair({ ...raw, first: raw.first + ' ' }), /published takes/);
});
