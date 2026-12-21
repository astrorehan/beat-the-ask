import { test } from 'node:test';
import assert from 'node:assert/strict';
import { price, validListing } from '../shared/rules.js';
import { sandbox } from './harness.mjs';

// Independent calculation. Count what is left above the seller floor,
// rounding the remaining balance up at each step. The UI and program
// subtract discounts rounded down. A change of floor translates all three
// prices equally, so cover every permitted spread at a representative floor.
function remaining(spread, assist, score) {
  const shared = Math.ceil((spread * (128 - assist)) / 128);
  const paid = Math.ceil((shared * (64 - score)) / 64);
  const solo = Math.ceil((spread * (64 - score)) / 64);
  return { shared, paid, solo };
}

test('8,433,100 client quotes preserve seller floors, rounding and balances for every valid gap and score', () => {
  let quotes = 0;
  const prior = new Int32Array(65);
  for (let gap = 2; gap <= 999; gap++) {
    const minimum = 100,
      spread = gap * 100,
      ask = minimum + spread;
    assert.ok(validListing(ask, minimum));
    prior.fill(ask);
    for (let pass = 0; pass <= 64; pass++) {
      let last = ask;
      for (let score = 0; score <= 64; score++) {
        const { shared, paid, solo } = remaining(spread, pass, score);
        const extra = solo - paid;
        for (let eligible = 0; eligible <= 1; eligible++) {
          const q = price(ask, minimum, pass, score, Boolean(eligible));
          const fee = eligible ? (extra - (extra % 10)) / 10 : 0;
          if (
            q.publicPrice !== minimum + shared ||
            q.total !== minimum + paid ||
            q.extra !== extra ||
            q.helper !== fee ||
            q.helper < 0 ||
            q.seller < minimum ||
            q.seller + q.helper !== q.total ||
            q.saved !== spread - paid ||
            q.personal !== shared - paid ||
            q.total > prior[score] ||
            q.total > last ||
            (score === 64 && (q.total !== minimum || q.helper !== 0))
          )
            assert.fail(JSON.stringify({ gap, pass, score, eligible, q }));
          quotes++;
        }
        last = prior[score] = minimum + paid;
      }
    }
  }
  assert.equal(quotes, 8433100);
});

test('selected edge quotes match the SBF payout across rounding, self-assists and one-credit floors', () => {
  for (const [high, low, pass, score, self] of [
    [3, 1, 1, 1, false],
    [3, 1, 64, 63, false],
    [1000, 1, 63, 61, false],
    [551, 89, 43, 50, false],
    [128, 64, 39, 32, false],
    [128, 64, 40, 32, true],
    [19, 7, 63, 0, true],
    [384, 1, 64, 0, false],
  ]) {
    const d = sandbox();
    const helper = d.join(),
      buyer = self ? helper : d.join();
    const seller = d.runtime.operator;
    const ask = high * 100,
      minimum = low * 100;
    const m = d.press(0, { ask, minimum });
    const a = d.perform(helper, m, pass);
    d.play(helper, m, 'finish', { revision: a.revision, mode: 1 });
    const turn = score ? d.perform(buyer, m, score) : d.record(m);
    const before = d.book();
    const sellerBefore = d.member(seller).balance;
    const q = price(ask, minimum, pass, score, !self);
    const expected = remaining(ask - minimum, pass, score).paid + minimum;
    assert.equal(q.total, expected);
    assert.ok(expected <= d.member(buyer).balance);
    d.play(buyer, m, 'buy', { revision: turn.revision, played: !!score, expected });
    d.save('both', m);
    const record = d.record(m);
    assert.equal(record.sale.price, q.total);
    assert.equal(record.sale.reward, q.helper);
    assert.equal(record.sale.assistance, pass);
    assert.equal(record.sale.score, score);
    assert.equal(record.owner, buyer.publicKey.toBase58());
    assert.equal(d.member(seller).balance, sellerBefore + q.seller);
    assert.equal(d.member(helper).royalties, q.helper);
    assert.equal(d.member(buyer).balance, 38400 - q.total);
    assert.equal(d.book().deposits, before.deposits);
    assert.equal(
      d.book().members.reduce((sum, m) => sum + m.balance, 0),
      before.deposits,
    );
  }
});
