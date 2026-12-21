// Play through a symmetric delay, then lose a response and a request.
// The client cannot ask the program to score its own clock or fix a lost hit.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { openStore, click, title } from './browser.mjs';
import { Shop } from '../server/shop.mjs';
import { Storage } from '../server/storage.mjs';
import { verifyReceipt } from '../server/verify.mjs';
import { BEAT, KEYS, price, review } from '../shared/rules.js';
import { latencyStats } from '../shared/metrics.js';

test('a slow link loses a tap, an acknowledgement and the final purchase response without a double debit', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'beat-lag-'));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const store = new Storage(dir);
  const shop = new Shop({ storage: store });
  const { page: p } = await openStore(t, { shop, timeout: 12000 });
  const now = () => shop.state().records[0];
  const stage = p.locator('#stage');
  const timings = [];
  const deliveries = [];
  const tap = shop.tap.bind(shop);
  shop.tap = (input) => {
    const start = performance.now();
    try {
      return tap(input);
    } finally {
      timings.push(performance.now() - start);
    }
  };

  // Beat numbers start at 1. Lose the reply to beat 13, the request for
  // beat 22 and the purchase reply. Delay the reply to beat 30 until after 31.
  let submitted = 0,
    lostSale = null;
  const returned = [];
  const link = 100;
  await p.route('**/api/{time,state,prepare,complete,tap,receipts/*}', async (route) => {
    const request = route.request();
    const i = request.url().endsWith('/tap') ? request.postDataJSON().index : -1;
    await wait(link);
    if (i === 21) return route.abort('failed');
    if (request.url().endsWith('/complete')) submitted++;
    const response = await route.fetch({ maxRetries: 0 });
    if (i !== -1)
      deliveries.push({
        index: i,
        status: response.status(),
        at: Date.now() - now().run.startsAt - BEAT * i,
      });
    await wait(link + (i === 29 ? 660 : 0));
    if (i === 12) return route.abort('failed');
    if (request.url().endsWith('/complete') && response.ok()) {
      const result = await response.json();
      if (result.tx.label === 'buy') {
        lostSale = result.receipt;
        return route.abort('failed');
      }
    }
    if (i !== -1) returned.push(i);
    return route.fulfill({ response });
  });

  await click(p, 'start');
  await click(stage, 'begin');
  await stage.locator('[data-pad]').first().waitFor();
  await p.locator('[data-state=live]').waitFor();
  assert.equal(await stage.locator('[data-er]').innerText(), 'Local · 0 signed');
  await p.evaluate(() => {
    const node = document.querySelector('[data-er]');
    window.tapLog = [];
    new MutationObserver(() => window.tapLog.push([node.dataset.status, node.textContent])).observe(
      node,
      { attributes: true, childList: true, subtree: true },
    );
  });
  const record = now();
  const lag = record.run.lagMs;
  t.diagnostic('Emulated 200 ms RTT. Contract compensated ' + lag + ' ms.');
  assert.ok(lag >= link - 3 && lag <= 135);
  // Time the keyboard events in the renderer. A separate Playwright command
  // on every beat would add the automation driver's own round-trip to the
  // emulated link. The real keyboard handler, guest signing and clock on
  // the validator still determine which attempts are accepted.
  const pressTimes = await p.evaluate(
    ({ start, beat, keys }) =>
      Promise.all(
        keys.map(
          (key, i) =>
            new Promise((resolve) => {
              const target = start + beat * i;
              setTimeout(
                () => {
                  const at = Date.now();
                  const options = {
                    key: key.toLowerCase(),
                    code: 'Key' + key,
                    bubbles: true,
                    cancelable: true,
                  };
                  const element = document.activeElement;
                  element.dispatchEvent(new KeyboardEvent('keydown', options));
                  element.dispatchEvent(new KeyboardEvent('keyup', options));
                  resolve(at - target);
                },
                Math.max(0, target - Date.now() - 7),
              );
            }),
        ),
      ),
    { start: record.run.startsAt, beat: BEAT, keys: record.lanes.map((lane) => KEYS[lane]) },
  );
  await p.locator('[data-state=offer]').waitFor();
  const end = now();
  const points = end.run.points;
  const absent = record.lanes.flatMap((_, i) => ((end.run.attempted >>> i) & 1 ? [] : [i]));
  t.diagnostic(
    'Missing input indices ' +
      JSON.stringify(absent) +
      ', peak key dispatch delay ' +
      Math.max(...pressTimes) +
      ' ms, peak response arrival before return delay ' +
      Math.max(...deliveries.map(({ at }) => at)) +
      ' ms.',
  );
  if (end.tapCount !== 31) t.diagnostic(JSON.stringify({ pressTimes, deliveries }));
  assert.equal(end.tapCount, 31);
  assert.equal(deliveries.length, 31);
  assert.equal(returned.length, 30);
  assert.ok(returned.indexOf(29) > returned.indexOf(30));
  const log = await p.evaluate(() => window.tapLog);
  assert.ok(log.some(([status]) => status === 'pending'));
  assert.ok(log.some(([status, label]) => status === 'confirmed' && label === 'Local · 31 signed'));
  assert.ok(log.every(([, label]) => label !== 'Local · 32 signed'));
  assert.equal(end.run.attempted, (0xffffffff ^ (1 << 21)) >>> 0);
  assert.notEqual(end.run.notes[12], 0);
  assert.equal(end.run.notes[21], 0);
  assert.equal(review(end.run.notes).points, points);
  assert.ok(points >= 56 && points <= 62);
  const total = price(record.ask, record.minimum, 0, points).total;
  assert.equal(await stage.locator('[data-total]').getAttribute('data-total'), String(total));
  await click(stage, 'buy-take');
  await title(p, 'It’s yours!');
  await p
    .locator('#modal[open]')
    .getByText(/verified your purchase from the signed receipt/)
    .waitFor();
  assert.equal(submitted, 3, 'exactly one join, start and purchase submission');
  assert.ok(lostSale);
  assert.equal(lostSale, now().proof.sale);
  assert.equal(shop.state().trades, 1);
  assert.equal(shop.state().players[0].balance, 38400 - total);
  assert.equal(now().sale.price, total);
  const replay = verifyReceipt(store.receipt(now().proof.sale), shop.authority);
  assert.equal(replay.points, points);
  const size = (await stat(join(dir, 'ledger.json'))).size;
  const restored = new Shop({ storage: new Storage(dir) });
  assert.deepEqual(restored.state().records[0], now());
  assert.equal(restored.state().trades, 1);
  assert.equal(restored.state().players[0].balance, 38400 - total);
  assert.ok(restored.audit());
  t.diagnostic(
    'Score ' +
      points +
      '/64, paid ' +
      total / 100 +
      ' cr. Saved ledger ' +
      Math.round(size / 1024) +
      ' KiB.',
  );
  const ms = latencyStats(timings);
  t.diagnostic(
    '31 signed inputs, 30 HTTP replies, 1 verified purchase after the missing reply, 1 debit after restart.',
  );
  t.diagnostic(
    'Tap, SBF, disk and publish in ms · median ' +
      ms.median +
      ' · p95 ' +
      ms.p95 +
      ' · worst ' +
      ms.worst,
  );
});
