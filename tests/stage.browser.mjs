import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore, click } from './browser.mjs';
import { geometry, laneScale, laneX } from '../web/perspective.js';

const sizes = [
  [1440, 900],
  [1280, 720],
  [1024, 768],
  [900, 600],
  [810, 1080],
  [390, 844],
  [375, 667],
  [320, 568],
  [844, 390],
  [667, 320],
  [480, 320],
];
async function stageBounds(p, checkDemo = true) {
  await p.evaluate(() => document.fonts.ready);
  const failures = [];
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    const bounds = await p.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const rect = (el) => el.getBoundingClientRect();
      const failures = [];
      const stage = document.querySelector('#stage');
      if (stage.scrollHeight > innerHeight || stage.scrollWidth > innerWidth) failures.push('scroll');
      const board = stage.querySelector('.beat-board');
      const r = rect(board);
      const cue = stage.querySelector('.ready-card');
      const center = stage.querySelector('#notes');
      const px = Math.min(window.devicePixelRatio || 1, 2);
      if (Math.abs(center.width - r.width * px) > 1 || Math.abs(center.height - r.height * px) > 1)
        failures.push('canvas scale');
      if (document.activeElement.id !== 'stage') failures.push('keyboard focus');
      if (r.height < 150) failures.push('not enough play space');
      for (const el of stage.querySelectorAll(
        'button,.current-amount,[data-rival-price],.counts,.offer-details,.stage-time-label',
      )) {
        const b = rect(el);
        if (!b.width || !b.height) continue;
        if (b.top < 0 || b.bottom > innerHeight + 0.5 || b.left < 0 || b.right > innerWidth + 0.5)
          failures.push(el.className + ' outside');
        if (el.clientWidth + 1 < el.scrollWidth) failures.push(el.className + ' text overflow');
        if (
          el.matches('button') &&
          document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('button') !== el
        )
          failures.push(el.className + ' blocked');
      }
      return {
        width: r.width,
        height: r.height,
        bottom: cue ? rect(cue).bottom - r.top : 0,
        failures,
      };
    });
    const view = geometry(bounds.width, bounds.height);
    if (checkDemo && bounds.bottom > view.mark + 1) bounds.failures.push('timing line hidden');
    if (bounds.failures.length) failures.push({ width, height, ...bounds });
  }
  assert.deepEqual(failures, []);
}

test('watching the cue, touching the projected lanes and practicing need no transaction', async (t) => {
  const { page: p, shop } = await openStore(t, {
    context: { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1.5 },
  });
  const origin = shop.state();
  const record = origin.records[0];
  await click(p, 'start');
  await p.locator('.ready-card').waitFor();
  await stageBounds(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await click(p.locator('#stage'), 'practice');
  await p.locator('[data-state=practice]').waitFor();
  await p.locator('[data-countdown]').waitFor();
  assert.equal(await p.locator('.beat-slots i:visible').count(), 8);
  assert.equal(await p.locator('[data-personal]').textContent(), 'Practice');
  const bb = await p.locator('#notes').boundingBox();
  const view = geometry(bb.width, bb.height);
  // Use a point in the outer quarter of the visual lane rather than the
  // unprojected screen quarter, where a rectangular tap grid would miss.
  const y = view.height * 0.12;
  for (const [lane, shift] of [
    [0, 0.41],
    [3, -0.41],
    [2, -0.27],
    [1, 0.27],
  ]) {
    const x = laneX(view, lane, y) + shift * laneScale(view, y) * view.laneWidth;
    await p.touchscreen.tap(bb.x + x, bb.y + y);
    await p.locator(`.pad.active[data-pad="${lane}"]`).waitFor({ state: 'attached' });
  }
  await p.locator('.beat-slots .current').first().waitFor();
  assert.equal(await p.locator('[data-amount]').innerText(), '0 / 16');
  assert.equal(await p.locator('[data-spot]').count(), 1);
  assert.equal(await p.locator('.stage-setting').getAttribute('data-scene'), String(record.artwork));
  await p.keyboard.press('Escape');
  await p.locator('.hero').waitFor();
  assert.equal(shop.state().eventId, origin.eventId);
  assert.equal(shop.state().players.length, 0);
  assert.equal(shop.state().records[0].run.player, null);
});

test('the offline race keeps the two offers visible through a viewport change', async (t) => {
  const { page: p, shop } = await openStore(t);
  const id = shop.state().eventId;
  await p.goto(new URL('/example.html#challenge', p.url()).href);
  await p.locator('.ready-card').waitFor();
  await stageBounds(p);
  assert.equal(await p.locator('[data-amount]').innerText(), '108 cr');
  assert.equal(await p.locator('[data-rival-price]').innerText(), '108 cr');
  assert.equal(await p.locator('.price-ticket .guest-face').count(), 2);
  await p.setViewportSize({ width: 1280, height: 720 });
  await click(p, 'begin');
  await p.locator('[data-state=live]').waitFor();
  const duet = p.locator('.duet-notes i');
  assert.equal(await duet.count(), 32);
  assert.equal(await p.locator('.price-ticket .lead-crown').count(), 2);
  await p.locator('.duet-notes .playing').first().waitFor();
  const entry = p.locator('.price-ticket[data-leader=rival]');
  await entry.waitFor({ timeout: 6500 });
  assert.equal(
    await entry.locator('.rival .lead-crown').evaluate((el) => getComputedStyle(el).opacity),
    '1',
  );
  assert.equal(
    await entry.locator('.offer-now .lead-crown').evaluate((el) => getComputedStyle(el).opacity),
    '0',
  );
  assert.match(await p.locator('[data-score-hint]').innerText(), /Behind by .* cr/);
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(await p.locator('.stage-record-info .with-reply').isVisible());
  await p.keyboard.press('Escape');
  await p.locator('.sale-story').waitFor();
  assert.equal(shop.state().eventId, id);
});
