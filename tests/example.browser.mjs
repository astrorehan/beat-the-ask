import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore, click, startOfflineRound } from './browser.mjs';
import { setTimeout as wait } from 'node:timers/promises';
import { KEYS, credits } from '../shared/rules.js';
import { readFile } from 'node:fs/promises';
import { readMusic } from '../web/sleeve-file.js';
import { openEdition } from '../web/edition.js';
import { readChallenge } from '../web/challenge.js';

test('the sample sale plays both signed parts without joining, submitting or changing the current shop', async (t) => {
  const {
    page: p,
    shop,
    service,
  } = await openStore(t, { context: { viewport: { width: 390, height: 844 } } });
  const original = shop.state().eventId;
  const writes = [];
  service.server.on('request', (req) => {
    if (req.method !== 'GET') writes.push(req.url);
  });
  await click(p, 'example');
  const outer = p.locator('#record-drop');
  const frame = outer.frameLocator('iframe');
  await frame.locator('.sale-story').waitFor();
  await frame.getByText('158 signatures checked offline').waitFor();
  assert.match(
    await frame.locator('#evidence').textContent(),
    /validator signed 3 base-layer transactions/,
  );
  const score = () => frame.locator('[data-play-price] strong').innerText();
  const side = (key) => frame.locator('[data-side="' + key + '"][aria-pressed=true]');
  assert.match(await score(), /86 cr/);
  await frame.locator('[data-side=pass]').click();
  assert.match(await score(), /88 cr/);
  for (const w of [
    320, 360, 375, 390, 579, 580, 581, 620, 720, 740, 805, 806, 890, 1040, 1041, 1180, 1440,
  ]) {
    await p.setViewportSize({ width: w, height: 860 });
    const overflow = await frame.locator('body').evaluate((el) => el.scrollWidth > window.innerWidth);
    assert.equal(overflow, false, 'Overflow at width ' + w);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await click(frame, 'play-sale');
  await frame.getByRole('button', { name: 'Stop replay', exact: true }).waitFor();
  await side('pass').waitFor();
  await frame.locator('.copy-toggle[aria-label=Pause]').waitFor();
  assert.doesNotMatch(await score(), /^88 cr/);
  await side('b').waitFor({ timeout: 22500 });
  await frame.locator('.copy-toggle[aria-label=Pause]').waitFor();
  assert.doesNotMatch(await score(), /^86 cr/);
  await frame
    .getByRole('button', { name: 'Replay · 32 sec', exact: true })
    .waitFor({ timeout: 22500 });
  await frame.locator('.copy-toggle[aria-label=Play]').waitFor();
  assert.equal(await frame.locator('#seek').inputValue(), '0');
  assert.match(await score(), /86 cr/);
  await frame.getByRole('button', { name: 'Beat 86 cr' }).click();
  await frame.locator('.ready-card').waitFor();
  assert.match(await frame.locator('[data-amount]').innerText(), /108 cr/);
  assert.match(await frame.locator('[data-rival-price]').innerText(), /108 cr/);
  const start = await startOfflineRound(frame, () => click(frame, 'begin'));
  const lanes = shop.publicRecord(shop.entry(1)).lanes;
  for (const [i, lane] of lanes.entries()) {
    await wait(Math.max(0, start + 500 * i - Date.now()));
    if (i % 4 !== 1) await p.keyboard.press(KEYS[lane].toLowerCase());
  }
  const result = frame.locator('[data-race-result]');
  await result.waitFor();
  assert.match(await result.innerText(), /You beat the buyer/);
  await frame.locator('[data-side=jam][aria-pressed=true]').waitFor();
  const playback = result.locator('[data-do=race-audio]');
  await result.getByRole('button', { name: 'Pause your race' }).waitFor();
  await playback.click();
  const chart = result.getByRole('slider');
  await chart.fill('32');
  assert.equal(await result.locator('[data-their-price]').innerText(), '86 cr');
  assert.equal(await frame.locator('#seek').inputValue(), '15.5');
  const lastOffer = await result.locator('[data-your-price]').innerText();
  await chart.press('ArrowLeft');
  assert.equal(await result.locator('[data-review-beat]').innerText(), '31');
  assert.equal(await frame.locator('#seek').inputValue(), '15');
  await frame.locator('[data-side=b]').click();
  await chart.fill('16');
  await side('jam').waitFor();
  assert.equal(await frame.locator('#seek').inputValue(), '7.5');
  await playback.click();
  await result.getByRole('button', { name: 'Pause your race' }).waitFor();
  await result
    .locator('[data-review-beat]')
    .filter({ hasText: /^(1[7-9]|2\d|3[0-2])$/ })
    .waitFor();
  await playback.click();
  const lesson = result.locator('[data-do=one-beat]');
  await lesson.click();
  await result.locator('[data-hear=actual]').waitFor();
  await result.locator('[data-hear=perfect]').waitFor();
  await lesson.click();
  assert.equal(await lesson.getAttribute('aria-pressed'), 'false');
  const [download] = await Promise.all([p.waitForEvent('download'), click(frame, 'save-challenge')]);
  const filename = download.suggestedFilename();
  assert.match(filename, /^BTA-001-Afterglow-Challenge\.png$/);
  if (process.env.BTA_TEST_CARD) await download.saveAs(process.env.BTA_TEST_CARD);
  const png = await readFile(await download.path());
  assert.equal(png.readUInt32BE(16), 1080);
  assert.equal(png.readUInt32BE(20), 1080);
  const { edition, challenge } = readMusic(png);
  const checked = await openEdition(edition);
  const target = readChallenge(edition, checked, challenge);
  assert.equal(checked.story.quote.total, 8600);
  assert.equal(checked.signatures, 158);
  assert.ok(target.goal < 8600);
  assert.equal(lastOffer, credits(target.goal) + ' cr');
  assert.equal(target.prices[0], 10800);
  assert.match(
    await frame.locator('[data-outcome]').innerText(),
    new RegExp('^' + target.points + '/64'),
  );
  await frame.locator('[data-race-result]').getByRole('button', { name: 'Retry' }).click();
  await frame.locator('.ready-card').waitFor();
  await p.keyboard.press('Escape');
  await frame.locator('.ready-card').waitFor({ state: 'hidden' });
  await frame
    .locator('#open-sleeve')
    .setInputFiles({ name: filename, mimeType: 'image/png', buffer: png });
  await side('friend').waitFor();
  await frame
    .locator('.friend-invite')
    .getByText(/Unsigned practice/)
    .waitFor();
  assert.equal(await frame.locator('[data-do=race-friend]').innerText(), target.label);
  assert.match(await frame.locator('.story-paid').innerText(), /86 cr/);
  assert.equal(await frame.locator('[data-do=challenge]').innerText(), 'Beat 86 cr');
  await frame.getByText('158 signatures checked offline').waitFor();
  for (const width of [320, 375, 625, 626, 721, 1080, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    assert.equal(
      await frame.locator('body').evaluate((el) => el.scrollWidth > window.innerWidth),
      false,
    );
  }
  await click(frame, 'race-friend');
  await frame.locator('.ready-card').waitFor();
  assert.ok(await frame.locator('#toast').isHidden());
  assert.equal(await frame.locator('.rival .score-label').innerText(), 'Friend');
  assert.match(await frame.locator('[data-rival-price]').innerText(), /108 cr/);
  await p.keyboard.press('Escape');
  await frame.locator('.ready-card').waitFor({ state: 'hidden' });
  await click(frame, 'challenge');
  await frame.locator('.ready-card').waitFor();
  assert.equal(await frame.locator('.rival .score-label').innerText(), 'Buyer');
  await p.keyboard.press('Escape');
  await frame.locator('.ready-card').waitFor({ state: 'hidden' });
  await p.locator('[data-return-store]').click();
  await outer.waitFor({ state: 'hidden' });
  assert.equal(shop.state().eventId, original);
  assert.equal(shop.state().players.length, 0);
  assert.deepEqual(writes, []);
});

test('the listening copy keeps a stable mixer, follows the current note and plays the four keys', async (t) => {
  const { page: p, shop } = await openStore(t);
  await p.goto(new URL('/example.html', p.url()).href);
  await p.locator('.copy-player .wave-bars:first-child i').first().waitFor();
  await p.evaluate(() => document.fonts.ready);
  const first = shop.state().records[0];
  const side = (k) => p.locator('[data-side="' + k + '"]');
  const seek = p.locator('#seek');
  const actionTop = () =>
    p.locator('.story-actions').evaluate((el) => el.getBoundingClientRect().y + scrollY);
  for (const [width, height] of [
    [1440, 900],
    [1200, 730],
    [838, 940],
    [390, 844],
    [320, 640],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const start = await actionTop();
    for (const key of ['a', 'pass', 'b']) {
      // A click may have scrolled the browser to the controls. Compare
      // document positions with scroll offset included.
      await side(key).click();
      await seek.fill('6.25');
      const y = await actionTop();
      assert.ok(Math.abs(y - start) <= 1, 'mixer moved at ' + width + 'px on ' + key);
    }
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
    const target = await p.locator('[data-do=challenge]').boundingBox();
    assert.ok(target.y >= 0 && target.y + target.height < height, 'challenge above fold at ' + width);
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  }
  const now = await p.locator('.keys-demo .note-now').getAttribute('data-lane');
  assert.equal(Number(now), first.lanes[12]);
  assert.match(await p.locator('[data-price]').textContent(), /13\/32/);
  const arm = p.locator('.copy-art .pickup');
  const tracking = () => arm.evaluate((el) => parseFloat(el.style.getPropertyValue('--tracking')));
  const initial = await tracking();
  await seek.fill('12.25');
  assert.ok((await tracking()) > initial);
  await p.evaluate(() => {
    window.heard = [];
    document.querySelector('.keys-demo').addEventListener('click', (e) => {
      const node = e.target.closest('button');
      if (node) window.heard.push(node.dataset.lane);
    });
  });
  for (const key of KEYS) await p.keyboard.press(key.toLowerCase());
  assert.deepEqual(await p.evaluate(() => window.heard), ['0', '1', '2', '3']);
  await click(p, 'toggle');
  await p.waitForFunction(() => document.querySelector('#seek').valueAsNumber > 12.38);
  await p.locator('.keys-demo button').last().click();
  assert.equal(await p.locator('.copy-toggle').getAttribute('aria-label'), 'Pause');
  await click(p, 'toggle');
  await click(p, 'see-proof');
  await p.locator('#evidence[open] .copy-entry').first().waitFor();
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'SUMMARY');
});
