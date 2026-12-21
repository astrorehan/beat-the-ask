import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { join } from 'node:path';
import { openStore, click, startOfflineRound } from './browser.mjs';
import { screenReview } from './screen.mjs';
import { BEAT, KEYS } from '../shared/rules.js';
test('a replay of one phrase changes only the audition, and a retry compares equal terms', async (t) => {
  const { page: p, shop, url } = await openStore(t, { timeout: 10000 });
  const initial = shop.eventId;
  const { check, finish } = screenReview(p, t);
  await p.goto(url + '/arcade.html');
  await click(p, 'start');
  const stage = p.locator('#stage');
  const run = async (hits) => {
    const start = await startOfflineRound(p, () => click(stage, 'begin'));
    const lanes = shop.state().records[0].lanes;
    for (let i = 0; i < hits; i++) {
      await delay(Math.max(0, start + i * BEAT - Date.now() - 8));
      await p.keyboard.press(KEYS[lanes[i]].toLowerCase());
    }
    await stage.locator('[data-state=offer]').waitFor({ timeout: 22000 });
  };
  await run(12);
  const compare = stage.locator('[data-do=one-beat]');
  const price = await stage.locator('[data-total]').getAttribute('data-total');
  const points = await stage.locator('.result-layout').getAttribute('data-points');
  assert.match(await compare.innerText(), /Save 2 cr/);
  for (const [width, height] of [
    [1366, 768],
    [890, 690],
    [390, 844],
    [360, 640],
    [320, 568],
    [740, 360],
  ]) {
    await p.setViewportSize({ width, height });
    assert.ok(
      await stage.evaluate((root) => root.scrollWidth <= root.clientWidth),
      'result width ' + width,
    );
    if (width === 390 || width === 1366) await check('one more beat ' + width);
    if (process.env.BTA_TEST_SHOTS)
      await p.screenshot({ path: join(process.env.BTA_TEST_SHOTS, 'compare-' + width + '.png') });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await compare.click();
  await stage.locator('[data-hear=actual]').waitFor();
  await stage.locator('[data-hear=perfect]').waitFor();
  await stage.locator('[data-do=one-beat][aria-pressed=false]').waitFor();
  assert.equal(await stage.locator('[data-total]').getAttribute('data-total'), price);
  assert.equal(await stage.locator('.result-layout').getAttribute('data-points'), points);
  await compare.click();
  await stage.locator('[data-hear=actual]').waitFor();
  await stage.locator('[data-mix=run]').click();
  await stage.locator('[data-mix=run][aria-pressed=true]').waitFor();
  assert.equal(await compare.getAttribute('aria-pressed'), 'false');
  await click(stage, 'again');
  await run(18);
  const history = await stage.locator('.beat-history').innerText();
  assert.ok(history.includes('Last ' + Number(price) / 100 + ' cr'));
  assert.match(history, /New best/);
  assert.equal(shop.eventId, initial);
  finish();
});
