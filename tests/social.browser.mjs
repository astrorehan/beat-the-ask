import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { openStore, click, dialogClick, title, modal } from './browser.mjs';
import { openEdition } from '../web/edition.js';
import { readMusic, readPacket } from '../web/sleeve-file.js';
import { restoreTake } from '../web/arcade-file.js';
import { samples } from '../shared/samples.js';
import { houseCatalog } from '../scripts/arcade.mjs';
import { screenReview } from './screen.mjs';

const card = (p) => p.locator('.share-sheet[open]');
async function ready(p) {
  const message = card(p).locator('[role=alert]');
  await card(p).locator('[data-card-save],[role=alert]').waitFor();
  if (await message.count()) assert.fail(await message.innerText());
  await card(p)
    .locator('img')
    .evaluate((im) => im.decode());
}
async function download(p, name) {
  const [file] = await Promise.all([
    p.waitForEvent('download'),
    card(p).locator('[data-card-save]').click(),
  ]);
  assert.match(file.suggestedFilename(), /-Card.png$/);
  if (process.env.BTA_TEST_SHOTS) await file.saveAs(join(process.env.BTA_TEST_SHOTS, name + '.png'));
  const png = await readFile(await file.path());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350]);
  return png;
}
test('a public devnet resale prints the original race, preserves the signed sale and survives chat recompression', async (t) => {
  const { page: p, shop, url } = await openStore(t, { timeout: 12000 });
  const { check, finish } = screenReview(p, t);
  const before = shop.eventId;
  const outbound = [];
  p.on('request', (req) => {
    if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== url) outbound.push(req.url());
  });
  await p.goto(url + '/devnet.html?take=resale');
  await click(p, 'record-card');
  await ready(p);
  assert.match(await card(p).locator('textarea').inputValue(), /Beat 86 cr.*Start at 108 cr/);
  assert.doesNotMatch(
    await card(p).locator('textarea').inputValue(),
    /https?:|localhost|127\.0|guest=/,
  );
  const png = await download(p, 'public-resale-card');
  const checked = await openEdition(readMusic(png).edition, samples.devnet.operator);
  assert.equal(checked.story.sale.price, 8600);
  assert.equal(checked.r.sale.price, 12000);
  assert.equal(checked.r.mint, '5YdgxT1yJQXmqJEHjMduQkAmdpiqZwUJEPdVRxNLRWTC');
  for (const width of [1280, 390, 320]) {
    await p.setViewportSize({ width, height: width === 320 ? 586 : 800 });
    assert.equal(await card(p).evaluate((d) => d.scrollWidth > d.clientWidth), false);
    if (process.env.BTA_TEST_SHOTS)
      await p.screenshot({ path: join(process.env.BTA_TEST_SHOTS, 'share-' + width + '.png') });
    if (width !== 390) await check('share QR ' + width);
  }
  const jpeg = await card(p)
    .locator('img')
    .evaluate((im) => {
      const c = document.createElement('canvas');
      c.width = 540;
      c.height = 675;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.67).split(',')[1];
    });
  await p.keyboard.press('Escape');
  await card(p).waitFor({ state: 'hidden' });
  await p.goto(url + '/arcade.html');
  await click(p, 'library');
  await click(p, 'open-code');
  await title(p, 'Open a practice code');
  await check('read QR image');
  await modal(p)
    .locator('[data-read-qr]')
    .setInputFiles({ name: 'chat.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg, 'base64') });
  await p.locator('.ready-card,#modal .panel-message:not([hidden])').first().waitFor();
  if (await modal(p).isVisible()) assert.fail(await modal(p).innerText());
  assert.equal(await p.locator('[data-rival-price]').innerText(), '108 cr');
  assert.match(await p.locator('.ready-card').innerText(), /Beat 86 cr/);
  assert.equal(await p.locator('[data-amount]').innerText(), '108 cr');
  await p.keyboard.press('Escape');
  await click(p, 'library');
  await click(p.locator('.saved-take'), 'save-mix');
  await dialogClick(p, 'share-card');
  await ready(p);
  const practice = restoreTake(readPacket(await download(p, 'arcade-race-card')), houseCatalog());
  assert.deepEqual(practice.record.run.notes, checked.r.lead.notes);
  assert.deepEqual(practice.record.assist.notes, checked.r.backing.notes);
  await p.keyboard.press('Escape');
  await title(p, 'Share & save');
  assert.deepEqual(outbound, []);
  assert.equal(before, shop.eventId);
  finish();
});

test('a direct shop purchase card carries its signed price and no invented score', async (t) => {
  const { page: p, shop } = await openStore(t, { timeout: 12000 });
  await click(p, 'buy');
  await dialogClick(p, 'confirm-buy');
  await title(p, 'It’s yours!');
  const before = shop.eventId;
  await dialogClick(p, 'share-card');
  await ready(p);
  const png = await download(p, 'buy-now-card');
  const checked = await openEdition(readMusic(png).edition, shop.authority);
  assert.equal(checked.r.sale.price, 12800);
  assert.equal(checked.story, null);
  assert.equal(checked.r.lead.points, 0);
  await p.keyboard.press('Escape');
  await title(p, 'It’s yours!');
  assert.equal(shop.eventId, before);
});

import { startOfflineRound } from './browser.mjs';
import { setTimeout as wait } from 'node:timers/promises';
import { KEYS } from '../shared/rules.js';
import { practiceFragment } from '../web/arcade-link.js';
import { practiceBase } from '../web/card-data.js';
import live from '../assets/daybreak.json' with { type: 'json' };

test('a guest pressing opens in its own unsigned session, can be played and re-shared, and leaves the house take and best alone', async (t) => {
  const { page: p, shop, url } = await openStore(t, { timeout: 12000 });
  const { r } = await openEdition(live);
  const base = practiceBase(
    { ...r, serial: 22, ask: 13300, minimum: 5100 },
    houseCatalog().map((c) => c.cut),
  );
  const run = { notes: Array(32).fill(91).fill(0, 20), points: 40 };
  const code = practiceFragment({ turn: 1, record: { ...base, run } });
  const before = shop.eventId;
  await p.goto(url + '/arcade.html' + code);
  await p.locator('.ready-card').waitFor();
  assert.equal(await p.locator('#track-title').innerText(), 'Daybreak');
  assert.match(await p.locator('.ready-card').innerText(), /Guest pressing/i);
  const start = await startOfflineRound(p, () => click(p, 'begin'));
  for (let i = 0; i < 12; i++) {
    await wait(Math.max(0, start + 500 * i - Date.now() - 12));
    await p.keyboard.press(KEYS[base.lanes[i]].toLowerCase());
  }
  await p.locator('[data-state=offer]').waitFor({ timeout: 18000 });
  await click(p.locator('#stage'), 'save-mix');
  await dialogClick(p, 'share-card');
  await ready(p);
  const packet = readPacket(await download(p, 'custom-card'));
  const saved = restoreTake(packet, houseCatalog());
  assert.deepEqual(saved.record.prices, r.prices);
  assert.equal(saved.record.ask, 13300);
  assert.equal(saved.record.serial, 22);
  assert.deepEqual(saved.record.assist.notes, run.notes);
  assert.equal(saved.turn, 2);
  assert.ok(saved.record.run.points);
  await p.keyboard.press('Escape');
  await dialogClick(p, 'close');
  await click(p.locator('#stage'), 'again');
  await p.locator('.ready-card').waitFor();
  assert.equal(await p.locator('#track-title').innerText(), 'Daybreak');
  await p.keyboard.press('Escape');
  await click(p, 'library');
  const entries = p.locator('.saved-take');
  assert.equal(await entries.count(), 2);
  await click(entries.first(), 'race-take');
  await p.locator('.ready-card').waitFor();
  assert.equal(await p.locator('#track-title').innerText(), 'Daybreak');
  await p.keyboard.press('Escape');
  await click(p, 'store');
  await p.locator('.hero[data-id="1"]').waitFor();
  assert.equal(await p.locator('#record-title').innerText(), 'Afterglow');
  assert.match(await p.locator('.hero .asking strong').innerText(), /^128\s+cr$/);
  assert.equal(shop.state().players.length, 0);
  assert.equal(shop.eventId, before);
});
