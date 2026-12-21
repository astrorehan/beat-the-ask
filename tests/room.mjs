// Linux-only rehearsal on loopback. No public signer or RPC.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openStage } from '../scripts/devnet/room.mjs';
import { openStore, click } from './browser.mjs';
import { screenReview } from './screen.mjs';
import { KEYS, BEAT, price } from '../shared/rules.js';
import { BASE } from '../server/runtime.mjs';
import { checkReceipt } from '../web/check-receipt.js';

test('the dedicated room and Instant Play use separate accounts, two ER performances and a base commit', async (t) => {
  const concert = await openStage(['--rehearse']);
  t.after(() => concert.close());
  const { page: p, url, shop: instant } = await openStore(t, { concert, timeout: 22000 });
  const shop = concert.shop;
  if (process.env.BTA_TRACE) {
    const tap = shop.tap.bind(shop);
    shop.tap = async (input) => {
      const at = Date.now();
      try {
        const answer = await tap(input);
        console.log(
          input.index,
          at - input.startsAt - 500 * input.index,
          Date.now() - at,
          answer.tx.rpcMs,
        );
        return answer;
      } catch (err) {
        console.log('Refused', input.index, err.code);
        throw err;
      }
    };
  }

  const original = instant.eventId;
  const rec = () => shop.state().records[0];
  const audit = screenReview(p, t);
  await p.locator('.stage-link').getByText('ER rehearsal').waitFor();
  await p.locator('.stage-link').click();
  await p.locator('.room-proof').waitFor();
  assert.equal(p.url(), url + '/live.html');
  assert.match(await p.locator('.venue').innerText(), /REHEARSAL/);
  await audit.check('two-validator session');
  const probe = await p.evaluate(async () => {
    const res = await fetch('/concert/api/prepare', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'withdrawToken', serial: 1, params: {} }),
    });
    return res.status;
  });
  assert.equal(probe, 403);
  await p.setViewportSize({ width: 390, height: 844 });
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 390);
  const stage = p.locator('#stage');
  async function play(hits) {
    await click(p, 'join-stage');
    await click(stage, 'begin');
    await stage.locator('[data-state=live]').waitFor({ timeout: 45000 });
    const { lanes, run } = rec();
    // Schedule browser key events on the recorded count-in, without an
    // extra Playwright round trip per beat. No clock or scoring mocks.
    const offsets = await p.evaluate(
      async ({ start, keys, beat }) => {
        return Promise.all(
          keys.map(
            (key, i) =>
              new Promise((resolve) => {
                const at = start + i * beat;
                setTimeout(
                  () => {
                    const offset = Date.now() - at;
                    for (const type of ['keydown', 'keyup'])
                      document.dispatchEvent(
                        new KeyboardEvent(type, {
                          key,
                          code: 'Key' + key,
                          bubbles: true,
                          cancelable: true,
                        }),
                      );
                    resolve(offset);
                  },
                  Math.max(0, at - Date.now() - 20),
                );
              }),
          ),
        );
      },
      {
        start: run.startsAt,
        keys: lanes.map((lane, i) => KEYS[(lane + Number(i >= hits)) % 4]),
        beat: BEAT,
      },
    );
    t.diagnostic(
      'Last key offset ' + offsets.at(-1) + ' ms, latest ' + Math.max(...offsets) + ' ms.',
    );
    await stage.locator('[data-state=offer]').waitFor();
    await stage
      .locator('.turn-timing')
      .getByText(/Median rollup confirmation/)
      .waitFor();
    assert.ok(rec().run.points > 0);
    assert.equal(
      rec().tapCount,
      32,
      'Signed attempts ' + rec().run.attempted.toString(2).padStart(32, '0'),
    );
  }
  await play(20);
  const first = rec().run.points;
  await click(stage, 'pass-take');
  await p.getByText('Your pass is on the record.').waitFor({ timeout: 45000 });
  await p.getByRole('link', { name: 'Switch to Guest 2' }).click();
  await p.getByText('Passed discount', { exact: false }).waitFor();
  await p
    .locator('.room-ledger article')
    .first()
    .locator('.room-proof')
    .filter({ hasText: /32 taps/ })
    .waitFor();
  await play(16);
  const expected = price(12800, 6400, first, rec().run.points);
  await click(stage, 'buy-take');
  await p.getByText(/One edition sold/).waitFor({ timeout: 45000 });
  await p.locator('.room-ledger article').first().locator('.room-proof').waitFor();
  await p
    .locator('.room-ledger article')
    .first()
    .locator('.room-timing')
    .getByText(/MagicBlock.*Median.*\/32 under 500 ms/)
    .waitFor();
  assert.equal(rec().sale.price, expected.total);
  assert.equal(shop.read(shop.entry(1), BASE).owner, rec().sale.buyer);
  assert.equal(instant.eventId, original);
  assert.equal(instant.state().players.length, 0);
  assert.equal(shop.state().players.length, 2);
  const id = rec().proof.sale;
  const receipt = await (await p.request.get(url + '/concert/api/receipts/' + id)).json();
  const check = await checkReceipt(receipt, shop.state(), id);
  assert.equal(check.notes, 32);
  assert.equal(check.baseCommits, 1);
  assert.equal(await p.locator('a[href*="explorer.solana"]').count(), 0);
  await click(p, 'replay-sale');
  await p.locator('[data-do=replay-sale][aria-pressed=true]').waitFor();
  await click(p, 'replay-sale');
  await audit.check('two-validator purchase');
  audit.finish();
  t.diagnostic(
    'Separate guest keys, 64 signed notes, 2 takes and 1 sale at ' +
      expected.total / 100 +
      ' credits.',
  );
});
