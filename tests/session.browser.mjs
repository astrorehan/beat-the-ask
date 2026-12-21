import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { Shop } from '../server/shop.mjs';
import { sample } from './price-sample.mjs';
import { openStore, click, modal, startOfflineRound } from './browser.mjs';
import { customer, single } from './customer.mjs';
import { KEYS } from '../shared/rules.js';
import { screenReview } from './screen.mjs';

test('two windows open one live SOL pressing, compete on the same chart and inspect the best offer', async (t) => {
  let clock, feed;
  const shop = new Shop({ stock: single, now: () => clock ?? Date.now() });
  const { page: p, open } = await openStore(t, {
    shop,
    timeout: 15000,
    subscribe(events) {
      feed = events;
      events.onStatus('connecting');
      return () => {};
    },
  });
  const q = await open('?guest=2');
  await p.locator('.session-band').waitFor();
  await p.locator('[data-do=play-session]:disabled').waitFor();
  clock = Math.floor(Date.now() / 500) * 500 - 16000;
  for (let i = 0; i < 32; i++) {
    clock += 500;
    feed.onFrame({ ms: clock, accounts: [0, 1, 2].map((j) => sample(clock, j)) });
    if (i === 30) await p.getByText('Sampling', { exact: true }).waitFor();
  }
  await p.locator('[data-do=play-session]:enabled').waitFor();
  for (const width of [320, 390, 780, 1280]) {
    await p.setViewportSize({ width, height: 815 });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
    const market = await p.locator('.floor-toggle').boundingBox();
    const stage = await p.locator('.stage-link').boundingBox();
    assert.ok(Math.abs(stage.y - market.y) < 10, 'The room link belongs on the market row.');
  }
  await Promise.all([click(p, 'play-session'), click(q, 'play-session')]);
  for (const page of [p, q]) {
    await page.locator('.ready-card').waitFor();
    await page.keyboard.press('Escape');
  }
  assert.equal(shop.records.size, 2);
  const a = customer(shop);
  a.act('join');
  const time = {
    get ms() {
      return clock;
    },
    set ms(n) {
      clock = n;
    },
  };
  a.perform(time, 2, 40);
  a.act('finish', { mode: 1 }, 2);
  await p.getByText(/Best 88 cr/).waitFor();
  await click(p, 'session-board');
  await modal(p).getByText('88 cr', { exact: true }).waitFor();
  const audit = screenReview(p, t);
  await audit.check('SOL session board');
  audit.finish();
  await modal(p).locator('.session-row').click();
  await modal(p).getByText('Signatures verified').waitFor();
  const timing = modal(p).locator('.receipt-timing');
  await timing.getByText('20 signed taps · MagicSVM').waitFor();
  const text = await timing.innerText();
  assert.match(text, /VM execution only/);
  assert.doesNotMatch(text, /rollup confirmation/);
  assert.equal(await timing.locator('.line dd').count(), 3);
});

test('instant duet opens from the store and switches solo to duet without buying', async (t) => {
  const { page: p, shop } = await openStore(t, { timeout: 14000 });
  const event = shop.eventId;
  await p.locator('.duet-start').click();
  const stage = p.locator('#stage');
  await stage.getByText(/Guitar lowered/).waitFor();
  const start = await startOfflineRound(p, () => click(stage, 'begin'));
  const r = shop.state().records[0];
  for (let i = 0; i < 16; i++) {
    await wait(Math.max(0, start + 500 * i - Date.now() - 10));
    await p.keyboard.press(KEYS[r.lanes[i]].toLowerCase());
  }
  await stage.getByText(/Guitar saved you/).waitFor({ timeout: 23000 });
  await stage.locator('[data-mix=buyer][aria-pressed=true]').waitFor();
  await stage.locator('[data-mix=run][aria-pressed=true]').waitFor();
  assert.equal(await stage.locator('.turn-timing').count(), 0);
  assert.equal(shop.eventId, event);
});

test('ordinary shop keeps the public room closed and offers unsigned play without any write', async (t) => {
  const { page: p, shop } = await openStore(t, { timeout: 18000 });
  const before = shop.eventId;
  const writes = [];
  p.on('request', (r) => {
    if (r.method() === 'POST') writes.push(r.url());
  });
  await p
    .locator('.stage-link')
    .getByText(/36\.93 ms median/)
    .waitFor();
  await p.locator('.stage-link').click();
  await p.getByText(/No live room is open/).waitFor();
  assert.equal(await p.locator('#access, [data-do=join-stage]').count(), 0);
  assert.deepEqual(await p.locator('.replay-stats dd').allTextContents(), [
    '36.93 ms',
    '99.16 ms',
    '308.78 ms',
  ]);
  await p.getByText(/64 of 64 taps.*500 ms/).waitFor();
  for (const width of [320, 390, 768, 1280]) {
    await p.setViewportSize({ width, height: 720 });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await p.getByRole('link', { name: 'Inspect the slowest tap' }).click();
  await p.locator('#modal[open]').getByText('Helper · Beat 22 / 32').waitFor();
  await p.goBack();
  await p.locator('.replay-stats').waitFor();
  const audit = screenReview(p, t);
  await audit.check('closed devnet room');
  audit.finish();
  await p.getByRole('link', { name: 'Play a 16-second duet' }).click();
  await p.locator('#stage .ready-card').waitFor();
  assert.equal(shop.eventId, before);
  assert.deepEqual(writes, []);
});
