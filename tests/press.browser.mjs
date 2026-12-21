import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openStore, click, dialogClick, title, modal } from './browser.mjs';
import { Shop } from '../server/shop.mjs';
import { sample } from './price-sample.mjs';
import { chart } from '../shared/rules.js';
import { archiveCut } from '../web/press.js';
import { verifyReceipt } from '../server/verify.mjs';

test('the studio signs the selected archive cut, survives concurrent updates and preserves long titles', async (t) => {
  const { page, open, shop } = await openStore(t, {
    context: { viewport: { width: 320, height: 640 } },
  });
  await click(page, 'press');
  const input = page.locator('#new-title');
  await input.fill('Oops #1');
  await page.locator('#press-form button[type=submit]').click();
  await page.locator('.studio-error:not([hidden])').waitFor();
  assert.equal(shop.state().records.length, 8);
  const name = 'WWW twelve twelve WWW!!!';
  await input.fill(name);
  await page.locator('[data-artwork="2"]').click();
  await page.locator('[data-mix="2"]').click();
  await page.locator('[data-asset="0"]').click();
  const archive = page.locator('#archive-clip');
  await archive.selectOption({ index: 2 });
  const index = Number(await archive.inputValue());
  const other = await open('?guest=2');
  await click(other, 'buy');
  await dialogClick(other, 'confirm-buy');
  await title(other, 'It’s yours!');
  assert.equal(await input.inputValue(), name);
  assert.equal(await archive.inputValue(), String(index));
  await page.locator('#press-form [type=submit]').click();
  await title(page, 'Freshly pressed');
  const r = shop.state().records.at(-1);
  assert.equal(r.title, name);
  assert.equal(r.mix, 2);
  assert.equal(r.asset, 0);
  assert.equal(r.artwork, 2);
  assert.equal(r.source, 1);
  assert.equal(r.owner, shop.state().players[1].key);
  assert.equal(r.artist, r.owner);
  assert.deepEqual(r.lanes, chart(r.prices));
  assert.deepEqual(r.prices, archiveCut(index).prices);
  assert.ok(!shop.state().recordings.some((row) => row.index === index));
  assert.equal(verifyReceipt(shop.storage.receipt(r.proof.press), shop.authority).record, name);
  await dialogClick(page, 'close');
  await page.locator('#record-title').waitFor();
  assert.equal(await page.locator('#record-title').textContent(), name);
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 320);
  await click(page, 'manage');
  await modal(page).locator('[data-do=list]').waitFor();
});

test('play, repeat, pause, seek, audition a single note and preview a studio take', async (t) => {
  const { page: p } = await openStore(t, { context: { viewport: { width: 320, height: 640 } } });
  const player = p.locator('#player');
  await click(p, 'listen');
  await player.waitFor();
  await click(player, 'loop');
  assert.equal(await player.locator('[data-do=loop]').getAttribute('aria-pressed'), 'true');
  await p.waitForFunction(
    () =>
      document.querySelector('.hero-actions').getBoundingClientRect().bottom <=
      document.querySelector('#player').getBoundingClientRect().top,
  );
  await click(player, 'music-toggle');
  await p.locator('#music-seek').fill('9.28');
  assert.equal(await player.locator('[data-time]').innerText(), '0:09');
  await click(player, 'music-toggle');
  await p.waitForFunction(() => Number(document.querySelector('#music-seek')?.value) > 9.55);
  await click(p, 'info');
  await modal(p).locator('#sample').fill('17');
  await p.getByRole('dialog').getByText('Note', { exact: false }).first().waitFor();
  await dialogClick(p, 'close');
  assert.equal(await player.locator('.player-toggle').getAttribute('aria-label'), 'Play preview');
  await click(player, 'stop-music');
  await click(p, 'press');
  await click(p, 'preview-draft');
  await player.locator('.player-label').getByText('Midnight Taxi').waitFor();
  await click(p, 'new-name');
  await click(player, 'stop-music');
  assert.ok(await player.isHidden());
});

test('retitling, replacing a cover and auditioning a different mix preserve the studio transport', async (t) => {
  const { page: p } = await openStore(t, { context: { viewport: { width: 1200, height: 756 } } });
  await click(p, 'press');
  await click(p, 'preview-draft');
  const player = p.locator('#player');
  await player.waitFor();
  await click(player, 'loop');
  const needle = await p.locator('.studio .pickup').elementHandle();
  const seek = player.locator('#music-seek');
  await seek.fill('4.85');
  await p.locator('#new-title').fill('Sidewalk Radio');
  await p.locator('[data-artwork="6"]').click();
  await p.locator('[data-mix="0"]').click();
  await p.waitForFunction(() => Number(document.querySelector('#music-seek')?.value) > 5.3);
  assert.equal(await player.locator('.player-label b').innerText(), 'Sidewalk Radio');
  assert.equal(
    await player.locator('.cover.art-6 img').getAttribute('alt'),
    'Sidewalk Radio record sleeve',
  );
  assert.ok(await needle.evaluate((el) => el.isConnected));
  assert.equal(await player.locator('[data-do=loop]').getAttribute('aria-pressed'), 'true');
  await click(player, 'music-toggle');
  await seek.fill('6.2');
  const stopped = await seek.elementHandle();
  await p.locator('[data-mix="2"]').click();
  await p.waitForFunction((el) => !el.isConnected, stopped);
  assert.equal(await player.locator('.player-toggle').getAttribute('aria-label'), 'Play preview');
  assert.equal(Number(await seek.inputValue()), 6.2);
  assert.equal(await p.locator('.studio-tape [data-preview-note]').textContent(), '13 / 32');
  assert.ok(await p.locator('.studio-preview #player').isVisible());
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator('body > #player').waitFor();
  assert.equal(Number(await seek.inputValue()), 6.2);
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.locator('.studio-preview #player').waitFor();
  const pill = await p.locator('.studio-end .btn').boundingBox();
  const controls = await player.boundingBox();
  assert.ok(controls.x + controls.width < pill.x);
  await click(p, 'store');
  await p.locator('body > #player').waitFor();
  assert.equal(Number(await seek.inputValue()), 6.2);
  await click(p, 'press');
  await p.locator('.studio-preview #player').waitFor();
  assert.equal(await p.locator('.studio-tape [data-preview-note]').textContent(), '13 / 32');
  await p.locator('[data-asset="1"]').click();
  assert.ok(await player.isHidden());
  assert.equal(await p.locator('.studio-tape [data-preview-head]').count(), 0);
  assert.match(await p.locator('.studio-tape .market-pair').textContent(), /ETH\/USD/);
});

test('a silent feed disables a live press without erasing the draft or silently switching sources', async (t) => {
  let feed, clock;
  const shop = new Shop({ stock: [], now: () => clock ?? Date.now() });
  const { page: p } = await openStore(t, {
    shop,
    query: '?page=press',
    context: { viewport: { width: 390, height: 844 } },
    subscribe(events) {
      feed = events;
      events.onStatus('connecting');
      return () => {};
    },
    timeout: 10000,
  });
  const fill = () => {
    clock = Math.floor(Date.now() / 500) * 500 - 16000;
    for (let i = 0; i < 32; i++) {
      clock += 500;
      feed.onFrame({ ms: clock, accounts: [0, 1, 2].map((j) => sample(clock, j)) });
    }
    clock = undefined;
  };
  const titleField = p.locator('#new-title');
  const live = p.locator('.live-tab');
  const button = p.locator('#press-form button[type=submit]');
  await titleField.fill('Last Train');
  await live.click();
  await p.locator('[data-mix="2"]').click();
  assert.ok(await button.isDisabled());
  fill();
  await p
    .locator('[data-source-hint]')
    .getByText(/latest 32/)
    .waitFor();
  assert.ok(await button.isEnabled());
  // No close, error, status event or new frame. Only the browser clock
  // protects the action until the connection's longer timeout fires.
  await p
    .locator('[data-source-hint]')
    .getByText(/Prices paused/)
    .waitFor();
  assert.ok(await button.isDisabled());
  assert.ok(await p.locator('[data-do=preview-draft]').isDisabled());
  assert.equal(await live.getAttribute('aria-pressed'), 'true');
  assert.equal(await p.locator('[data-progress]').textContent(), '0/32');
  assert.equal(await titleField.inputValue(), 'Last Train');
  assert.equal(await p.locator('[data-mix="2"]').getAttribute('aria-pressed'), 'true');
  assert.equal(shop.records.size, 0);
  await p.locator('.archive-tab').click();
  assert.ok(await button.isEnabled());
  assert.equal(await titleField.inputValue(), 'Last Train');
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 390);
});
