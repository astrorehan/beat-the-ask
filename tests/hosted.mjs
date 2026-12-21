import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDemo } from '../server/demo.mjs';
import { openStore } from './browser.mjs';

const folder = resolve(
  process.env.BTA_KIT || fileURLToPath(new URL('../showcase/', import.meta.url)),
);
const engines = process.env.BTA_KIT_ENGINES?.split(',') || ['chromium'];
for (const engine of engines)
  test(
    engine + ' · the interactive demo, devnet replay, local records and shop share one origin',
    async (t) => {
      const {
        page: p,
        url,
        service,
        shop,
      } = await openStore(t, { demo: loadDemo(folder), engine, timeout: 12500 });
      const event = shop.state().eventId;
      const external = [],
        media = [],
        mutations = [];
      p.on('request', (req) => {
        if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== url) external.push(req.url());
        if (/\/demo\/(gallery\/|record\/.*\.wav$)/.test(req.url())) media.push(req.url());
      });
      service.server.on('request', (req) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') mutations.push(req.url);
      });
      const deckProof = p.getByRole('button', { name: /Devnet replay/ });
      await deckProof.click();
      const dialog = p.locator('#record-drop[open]');
      const frame = dialog.frameLocator('iframe');
      await frame.getByText('Two scripted guests · Solana devnet').waitFor();
      assert.equal(await dialog.locator('iframe').getAttribute('src'), '/devnet.html');
      assert.equal(await frame.locator('.copy-edition .devnet-links a').count(), 2);
      await dialog.locator('[data-return-store]').click();
      await dialog.waitFor({ state: 'hidden' });
      assert.ok(await deckProof.evaluate((node) => node === document.activeElement));
      await p.locator('.demo-link').click();
      await p.locator('#verify-takes').waitFor();
      assert.equal(p.url(), url + '/demo/');
      assert.equal(await p.locator('#open-store').getAttribute('href'), '/#play-for-less');
      assert.equal(await p.locator('#deal-action').getAttribute('href'), '/#play-for-less');
      assert.equal(await p.locator('.actions .primary').getAttribute('id'), 'hear-deal');
      await p.getByRole('link', { name: 'Play for less', exact: true }).waitFor();
      assert.ok(await p.locator('#open-arcade').isHidden());
      await p.waitForLoadState('networkidle');
      const cold = await p.evaluate(
        () => performance.getEntriesByType('navigation')[0].encodedBodySize,
      );
      if (engine === 'chromium') {
        assert.ok(cold > 400000 && cold < 2350000);
        t.diagnostic(
          'Cold demo · ' + cold + ' encoded body bytes before selecting a mix or gallery still.',
        );
      }
      assert.deepEqual(media, []);
      await p.locator('.still').nth(5).click();
      await p.locator('#screen-image').evaluate((img) => img.decode());
      assert.equal(await p.locator('#screen-image').evaluate((img) => img.naturalWidth), 1440);
      assert.deepEqual(media, [url + '/demo/gallery/album.webp']);
      await p.keyboard.press('Escape');
      await p.locator('#position').fill('9.5');
      assert.equal(await p.locator('#seconds').textContent(), '0:09');
      assert.equal(await p.locator('audio[src]').count(), 0);
      await p.locator('[data-side=buyer]').click();
      await p.waitForFunction(() => document.querySelector('#sample-buyer').currentTime > 9.6);
      assert.equal(await p.locator('audio[src]').count(), 1);
      assert.ok(media.slice(1).every((path) => path.endsWith('/Afterglow-Buyer.wav')));
      await p.locator('#listen').click();
      await p.locator('#finish-duet').click();
      await p.locator('.ready-card').getByText('Finish the duet').waitFor();
      assert.equal(p.url(), url + '/arcade.html#duet');
      await p.keyboard.press('Escape');
      await p.goto(url + '/demo/Arcade.html');
      await p.locator('.hero-actions [data-do=start]').click();
      await p.locator('.ready-card').getByText('Play for less', { exact: true }).waitFor();
      await p.goto(url + '/demo/');
      for (const width of [320, 375, 691, 925, 1120, 1440]) {
        await p.setViewportSize({ width, height: 850 });
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
      }
      await p.locator('#preview-track').click();
      await p.waitForFunction(() => document.querySelector('#sample-a').currentTime > 0.25);
      await p.locator('#position').fill('7.25');
      await p.locator('[data-side=pass]').click();
      await p.waitForFunction(() => document.querySelector('#sample-pass').currentTime > 7.5);
      await p.locator('[data-side=buyer]').click();
      await p.waitForFunction(() => document.querySelector('#sample-buyer').currentTime > 7.6);
      await p.locator('[data-side=b]').click();
      await p.waitForFunction(() => document.querySelector('#sample-b').currentTime > 7.75);
      await p.locator('#listen').click();
      await p.locator('#position').fill('15.8');
      assert.equal(await p.locator('#readout-value').textContent(), '86 cr');
      assert.equal(await p.locator('video').count(), 0);
      await p.goto(url + '/demo/#beat-16');
      const note = p.locator('#one-note[open]');
      await note.waitFor();
      await note.locator('#note-play').click();
      await p.waitForFunction(() => !!document.querySelector('.note-count i:last-child.on'));
      await p.keyboard.press('k');
      assert.equal(await note.getAttribute('data-source'), 'practice');
      assert.doesNotMatch(await note.locator('#note-when').innerText(), /No tap/);
      await note.locator('#note-offset').fill('166');
      assert.equal(await note.locator('#note-price').innerText(), '86.25 cr');
      await note.locator('#note-check').click();
      await p.locator('#inspector[data-status=ok]').waitFor();
      assert.equal(await p.locator('#beat-key').innerText(), 'Key K');
      await p.locator('[data-take=first]').click();
      await p.locator('#replay').click();
      await p.getByText('158 signatures checked offline').waitFor();
      await p.locator('.sale-story').getByText('86.25', { exact: false }).first().waitFor();
      await p.goto(url + '/demo/?lang=id');
      await p.getByRole('link', { name: 'Verifikasi di Solana' }).click();
      await p.locator('#evidence[open] .devnet-links').waitFor();
      assert.equal(p.url(), url + '/devnet.html#proof');
      await p.goto(url + '/demo/?lang=id');
      await p.locator('#race').click();
      await p.locator('.ready-card').getByText('Beat 86 cr').waitFor();
      await p.locator('#stage [data-do=leave]').click();
      await p.locator('.sale-story').waitFor();
      await p.getByText('Two scripted guests · Solana devnet').waitFor();
      await p.goto(url + '/demo/?lang=id');
      await p.getByRole('link', { name: 'Main di toko' }).click();
      const ready = p.locator('#stage [data-mode=sale] .ready-card');
      await ready.getByText('Play for less', { exact: true }).waitFor();
      assert.equal(p.url(), url + '/?record=1');
      assert.equal(await p.locator('[data-amount]').innerText(), '128 cr');
      await p.keyboard.press('Escape');
      await p.locator('.hero-actions [data-do=start]').waitFor();
      await p.goto(url + '/demo/');
      await p.locator('#hear-deal').click();
      await p.locator('#deal-play:enabled').waitFor();
      await p.locator('#deal-action').click();
      await ready.waitFor();
      assert.equal(shop.state().eventId, event);
      assert.deepEqual(mutations, []);
      assert.deepEqual(external, []);
    },
  );
