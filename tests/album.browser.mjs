import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openStore } from './browser.mjs';
import { screenReview } from './screen.mjs';
import { ALBUM_SAMPLES } from '../audio/library.js';
import { Shop } from '../server/shop.mjs';
import { customer, fakeClock, single } from './customer.mjs';

async function save(page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-lp=save]').click(),
  ]);
  assert.equal(await file.failure(), null);
  const bytes = await readFile(await file.path());
  assert.equal(bytes.length, 44 + ALBUM_SAMPLES * 4);
  assert.equal(bytes.readUInt32LE(24), 48000);
  assert.equal(bytes.readUInt16LE(22), 2);
  return bytes;
}

test('the full song follows a verified duet, with a live player switch and matching WAV', async (t) => {
  const { page: p, url, shop } = await openStore(t, { timeout: 11000 });
  const eventId = shop.state().eventId;
  await p.goto(url + '/devnet.html');
  const entry = p.locator('[data-do=full-record]');
  const sheet = p.locator('.album-sheet[open]');
  const toggle = sheet.locator('[data-lp=toggle]');
  const players = sheet.locator('[data-lp=parts]');
  const seek = sheet.locator('[data-lp=seek]');
  await entry.click();
  await toggle.locator('.icon-pause').waitFor();
  assert.deepEqual(await sheet.locator('.album-points').allTextContents(), ['20 notes', '16 notes']);
  await sheet.locator('[data-cue="48"]').click();
  await sheet.getByText('20 played notes in this section.').waitFor();
  await sheet.locator('[data-cue="80"]').click();
  await sheet.getByText('16 played notes in this section.').waitFor();
  await sheet.locator('[data-cue="96"]').click();
  await sheet.getByText('36 played notes in this section.').waitFor();
  await p.waitForFunction(() => document.querySelector('[data-lp=seek]').valueAsNumber > 96.2);
  const a = Number(await seek.inputValue());
  const helper = sheet.locator('[data-musician=backing]');
  const lead = sheet.locator('[data-musician=lead]');
  const version = sheet.locator('.album-version');
  await sheet.locator('.album-notes .sounding').first().waitFor();
  assert.match(await version.textContent(), /Paid 86 cr · Helper earned 1 cr/);
  await helper.click();
  assert.equal(await players.getAttribute('aria-pressed'), 'mixed');
  assert.equal(await helper.getAttribute('aria-pressed'), 'false');
  await sheet.getByText('16 played notes in this section.').waitFor();
  assert.match(await version.textContent(), /If solo · Would pay 96 cr/);
  assert.ok(Number(await seek.inputValue()) >= a);
  await helper.click();
  await players.click();
  assert.equal(await players.getAttribute('aria-pressed'), 'false');
  await sheet.getByText(/Band only/).waitFor();
  assert.ok(Number(await seek.inputValue()) >= a);
  await toggle.click();
  assert.match(await version.textContent(), /Asked 128 cr/);
  const muted = await save(p);
  await players.click();
  const duet = await save(p);
  await lead.click();
  assert.match(await version.textContent(), /Next ask 108 cr/);
  const guitar = await save(p);
  await lead.click();
  await helper.click();
  const piano = await save(p);
  await players.click();
  assert.equal(await helper.getAttribute('aria-pressed'), 'true');
  assert.match(await version.textContent(), /Paid 86 cr/);
  const slice = (x, t, d = 1) => x.subarray(44 + t * 192000, 44 + (t + d) * 192000);
  assert.ok(slice(guitar, 48, 16).equals(slice(duet, 48, 16)));
  assert.ok(slice(piano, 48, 16).equals(slice(muted, 48, 16)));
  assert.ok(slice(piano, 80, 16).equals(slice(duet, 80, 16)));
  assert.ok(slice(guitar, 80, 16).equals(slice(muted, 80, 16)));
  for (const single of [piano, guitar]) {
    assert.ok(!slice(single, 96, 16).equals(slice(duet, 96, 16)));
    assert.ok(!slice(single, 96, 16).equals(slice(muted, 96, 16)));
  }
  for (let i = 44 + 96 * 192000; i < 44 + 112 * 192000; i += 372) {
    const sum = piano.readInt16LE(i) + guitar.readInt16LE(i) - muted.readInt16LE(i);
    assert.ok(Math.abs(sum - duet.readInt16LE(i)) <= 2);
  }
  assert.ok(slice(muted, 0, 48).equals(slice(duet, 0, 48)));
  for (const start of [48, 80, 96])
    assert.ok(!slice(muted, start, 16).equals(slice(duet, start, 16)));
  for (const rest of [66, 77, 114, 122, 127]) assert.ok(slice(muted, rest).equals(slice(duet, rest)));
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [680, 752],
    [844, 390],
    [1280, 800],
  ]) {
    await p.setViewportSize({ width, height });
    assert.equal(
      await sheet.evaluate((n) => n.scrollWidth - n.clientWidth),
      0,
      'full record width ' + width,
    );
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
    const close = sheet.locator('[data-lp=close]');
    assert.ok((await close.boundingBox()).y >= 0);
  }
  const audit = screenReview(p, t);
  await audit.check('full-length duet');
  audit.finish();
  await p.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  assert.ok(await entry.evaluate((el) => el === document.activeElement));
  assert.equal(await p.locator('#seek').inputValue(), '0');
  assert.equal(shop.state().eventId, eventId);
});

test('store prices follow the active instruments even when the signed pass arrives late', async (t) => {
  const time = fakeClock();
  const shop = new Shop({ stock: single, now: () => time.ms });
  const a = customer(shop),
    b = customer(shop);
  a.act('join');
  b.act('join');
  a.perform(time, 1, 40);
  const pass = a.act('finish', { mode: 1 }, 1);
  b.perform(time, 1, 32);
  const sale = b.act('buy', { played: true, expected: 8600 }, 1);
  const { page: p } = await openStore(t, { shop, query: '?record=1', timeout: 12000 });
  const before = shop.state().eventId;
  const path = '**/api/receipts/' + pass.receipt;
  const waiting = Promise.withResolvers();
  await p.route(path, async (route) => {
    await waiting.promise;
    await route.continue();
  });
  const button = p.locator('.track-info [data-do=full-record]');
  const lp = p.locator('.album-sheet[open]');
  const label = lp.locator('.album-version');
  await button.click();
  try {
    await lp.locator('[data-lp=toggle] .icon-pause').waitFor();
    await lp.locator('[data-cue="96"]').click();
    await lp.locator('[data-musician=backing]').click();
    assert.match(await label.textContent(), /^Solo · 120 BPM$/);
  } finally {
    waiting.resolve();
  }
  await lp.getByText('If solo · Would pay 96 cr').waitFor();
  assert.equal(await lp.locator('[data-musician=backing]').getAttribute('aria-pressed'), 'false');
  await lp.locator('[data-musician=backing]').click();
  await lp.getByText('Duet · Paid 86 cr · Helper earned 1 cr').waitFor();
  assert.ok(Number(await lp.locator('[data-lp=seek]').inputValue()) >= 96);
  await p.keyboard.press('Escape');
  await p.unroute(path);
  // A valid signature on a different action is still the wrong receipt.
  await p.route(path, (route) => route.fulfill({ json: shop.storage.receipt(sale.receipt) }));
  const reply = p.waitForResponse('**/api/receipts/' + pass.receipt);
  await button.click();
  await reply;
  await lp.locator('[data-lp=toggle] .icon-pause').waitFor();
  await p.waitForFunction(() => document.querySelector('[data-lp=seek]').valueAsNumber > 0.4);
  assert.equal(await label.textContent(), 'Duet · 120 BPM');
  await p.keyboard.press('Escape');
  assert.equal(shop.state().eventId, before);
});

test('a full-length studio cut loads only after selection, cancels during decoding and releases the deck', async (t) => {
  const { page: p, shop } = await openStore(t, { query: '?record=3', timeout: 10500 });
  assert.equal(await p.locator('#record-title').textContent(), 'High Tide');
  const before = shop.state().eventId;
  const button = p.locator('.track-info [data-do=full-record]');
  await button.waitFor();
  const loaded = () =>
    p.evaluate(
      () =>
        performance.getEntriesByType('resource').filter((r) => r.name.endsWith('-full.mp3')).length,
    );
  assert.equal(await loaded(), 0);
  const sheet = p.locator('.album-sheet[open]');
  await button.click();
  await p.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });
  await p.locator('.hero .preview-pill').click();
  await p.locator('#music-seek').waitFor();
  await button.click();
  await sheet.locator('[data-lp=toggle] .icon-pause').waitFor();
  assert.ok((await loaded()) >= 1);
  assert.equal(await p.locator('#music-seek').count(), 0);
  assert.equal(await sheet.locator('[data-lp=parts]').count(), 0);
  await sheet.getByText('Alto sax', { exact: true }).click();
  await p.waitForFunction(() => document.querySelector('[data-lp=seek]').valueAsNumber > 32.1);
  await sheet.locator('[data-lp=seek]').fill('127.8');
  await sheet.locator('[data-lp=toggle] .icon-play').waitFor();
  await sheet.locator('[data-lp=close]').click();
  await p.locator('.hero .preview-pill').click();
  await p.waitForFunction(() => document.querySelector('#music-seek')?.valueAsNumber > 0.1);
  assert.equal(shop.state().eventId, before);
});
