// Run against the extracted demo ZIP with BTA_KIT pointing at its directory,
// or the finished showcase/ folder. This test never starts a server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import { join, resolve, relative } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';
import axe from 'axe-core';
import { samples } from '../shared/samples.js';
import proof from '../assets/devnet-proof.json' with { type: 'json' };

const root = resolve(process.env.BTA_KIT || fileURLToPath(new URL('../showcase/', import.meta.url)));
const src = pathToFileURL(join(root, 'index.html')).href;
const engines = process.env.BTA_KIT_ENGINES?.split(',') ?? ['chromium'];

for (const name of engines)
  test(
    name + ' · interactive demo, two languages, all four mixes, comparison and verified challenge',
    async (t) => {
      const engine = { chromium, firefox, webkit }[name];
      const bin = engine === webkit && process.env.BTA_TEST_WEBKIT;
      const browser = await engine.launch(bin ? { executablePath: bin } : {});
      t.after(() => browser.close());
      const p = await browser.newPage({
        offline: true,
        reducedMotion: 'reduce',
        viewport: { width: 1440, height: 900 },
        locale: 'en-US',
        acceptDownloads: true,
      });
      p.setDefaultTimeout(10000);
      const external = [],
        errors = [];
      p.on('request', (r) => {
        if (!/^(file|data|blob):/.test(r.url())) external.push(r.url());
      });
      p.on('pageerror', (err) => errors.push(err.message));
      p.on('console', (line) => {
        if (line.type() === 'error') errors.push(line.text().slice(0, 220));
      });
      await p.goto(src);
      await p.locator('#total').getByText('86 cr', { exact: true }).waitFor();
      const resources = await p
        .locator('a[href], img[src], audio[data-clip]')
        .evaluateAll((nodes) =>
          nodes.map(
            (n) =>
              new URL(n.dataset.full || n.dataset.clip || n.href || n.src, document.baseURI).href,
          ),
        );
      for (const link of new Set(resources)) {
        if (link.startsWith('data:')) continue;
        assert.doesNotMatch(link, /\.(mp4|webm|mov|vtt|srt)([?#]|$)/i);
        if (link.startsWith('https://explorer.solana.com/tx/')) {
          assert.equal(
            link,
            'https://explorer.solana.com/tx/' +
              proof.recording.sale.payload.settlement.observedBase.signature +
              '?cluster=devnet',
          );
          continue;
        }
        const path = fileURLToPath(new URL(link));
        assert.equal(relative(root, path).startsWith('..'), false);
        assert.ok((await stat(path)).isFile());
      }
      await p.locator('[data-lang=id]').click();
      await p.locator('.rollup-link').click();
      assert.equal(p.url(), src + '?lang=id#devnet');
      await p.locator('#tap-trail').click();
      await p.locator('#modal[open] [data-proof-note]').waitFor();
      await p.goBack();
      await p
        .locator('html[lang=id] #rollup-median')
        .getByText(/36,93 ms/)
        .waitFor();
      await p.locator('[data-lang=en]').click();
      assert.equal(p.url(), src + '?lang=en#devnet');
      await p.locator('#follow-token').click();
      assert.equal(p.url(), src + '?lang=en#ownership');
      await p.setViewportSize({ width: 320, height: 680 });
      const trail = p.locator('#ownership');
      await trail.locator('.own-proof summary').click();
      await trail.locator('[data-hop="0"]').focus();
      for (const [i, holder] of [
        'escrow',
        'buyer',
        'helper',
        'escrow',
        'escrow',
        'escrow',
      ].entries()) {
        if (i) await p.keyboard.press('ArrowRight');
        assert.equal(
          await trail.locator('[data-hop][aria-pressed=true]').getAttribute('data-hop'),
          String(i),
        );
        assert.equal(
          await trail.locator('[data-holder].holding').getAttribute('data-holder'),
          holder,
        );
        assert.equal(await trail.locator('.holding b').textContent(), '1');
        assert.match(await trail.locator('#own-tx').textContent(), /^[1-9A-HJ-NP-Za-km-z]{85,88}$/);
        assert.ok(await trail.evaluate((n) => n.scrollWidth <= n.clientWidth));
      }
      assert.match(await trail.locator('#own-story').textContent(), /120 cr/);
      assert.equal(await trail.locator('#own-mint').textContent(), proof.recording.sale.payload.mint);
      assert.equal(
        await trail.locator('#own-explorer').getAttribute('href'),
        'https://explorer.solana.com/tx/' + samples.devnet.movement.resale + '?cluster=devnet',
      );
      await trail.locator('#resold-record').click();
      await p
        .locator('.copy-edition')
        .getByText(/Duet 86 cr · Resold for 120 cr/)
        .waitFor();
      assert.equal(await p.locator('.copy-entry').count(), 4);
      await p.locator('[data-do=inspect-tap]').click();
      const original = p.locator('#modal[open] [data-proof-note]');
      await original.getByText('86 cr', { exact: true }).waitFor();
      await original.getByText('85 + 1 cr', { exact: true }).waitFor();
      await p.keyboard.press('Escape');
      await p.locator('[data-do=full-record]').click();
      await p.getByText(/Original duet · Paid 86 cr/).waitFor();
      await p.locator('[data-lp=toggle] .icon-pause').waitFor();
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.goto(src);
      const traceHeight = await p
        .locator('.fresh-tape .tape')
        .evaluate((n) => n.getBoundingClientRect().height);
      assert.ok(traceHeight >= 84);
      await p.locator('#open-fresh').click();
      const chart = p.locator('.price-notes[open]');
      await chart.waitFor();
      assert.equal(await p.locator('#copy-title').innerText(), 'Daybreak');
      await chart.locator('[data-beat-key="2"]').click();
      assert.equal(await p.locator('#playhead').inputValue(), '2');
      assert.match(
        await chart.locator('[data-explain-key]').textContent(),
        /Rank 5 of 8 maps to J.*7 → 4 → 3/,
      );
      await p.locator('#playhead').fill('31');
      await chart.locator('[data-near="1"]').click();
      assert.equal(await p.locator('#playhead').inputValue(), '0');
      assert.equal(await chart.locator('[aria-pressed=true]').count(), 1);
      await p.locator('[data-do=full-record]').first().click();
      await p.locator('.album-sheet[open] [data-lp=toggle] .icon-pause').waitFor({ timeout: 20000 });
      await p.locator('[data-lp=close]').click();
      await p.locator('[data-do=see-proof]').click();
      await p
        .locator('#evidence[open]')
        .getByText(/8 signatures checked offline/)
        .waitFor();
      await p.goto(src);
      assert.ok(await p.locator('#open-store').isHidden());
      assert.equal(
        await p.locator('#deal-action').getAttribute('href'),
        'record/Afterglow-Devnet.html#challenge',
      );
      assert.equal(await p.locator('.actions #race').innerText(), 'Practice · 86 cr');
      await p.locator('#finish-duet').click();
      await p.locator('.ready-card').getByText('Finish the duet').waitFor();
      assert.match(await p.locator('[data-amount]').innerText(), /108 cr/);
      assert.equal(await p.locator('[data-do=buy]').count(), 0);
      await p.goto(src);
      await p.locator('.rollup-link').click();
      assert.equal(new URL(p.url()).hash, '#devnet');
      await p.locator('.rollup-report').click();
      await p.locator('#evidence[open] .sale-audit').waitFor();
      await p.goto(src);
      await p.locator('#verify-sale').click();
      await p.locator('#evidence[open] .devnet-links').waitFor();
      await p.goto(src);
      await p.locator('#open-arcade').click();
      await p.locator('.hero-art .cover img').evaluate((el) => el.decode());
      assert.equal(await p.locator('[data-card]').count(), 8);
      await p.locator('.hero-actions [data-do=duet]').click();
      await p.locator('.ready-card').getByText('Player 1', { exact: true }).waitFor();
      await p.goto(src);
      await p.evaluate(axe.source);
      await p.getByRole('button', { name: 'Verify both takes' }).click();
      await p.locator('#inspector[data-status=ok]').waitFor();
      assert.match(
        await p.locator('#inspect-summary').innerText(),
        /316 signatures verified · 6 local validator commits/,
      );
      assert.equal(await p.locator('#compare-beat').inputValue(), '16');
      assert.equal(await p.locator('#beat-key').innerText(), 'Key K');
      assert.equal(await p.locator('#beat-marks .changed').count(), 1);
      assert.equal(await p.locator('#beat-marks .changed').innerText(), 'K');
      assert.deepEqual(await p.locator('#row-first > *').allTextContents(), [
        'First',
        '166 ms late',
        '1 / 2',
        '109 cr',
      ]);
      assert.deepEqual(await p.locator('#row-second > *').allTextContents(), [
        'Final',
        '45 ms early',
        '2 / 2',
        '108 cr',
      ]);
      await p.locator('#hear-timing').click();
      await p.locator('.trace-table[data-playing=first]').waitFor();
      await p.locator('.trace-table[data-playing=second]').waitFor();
      await p.locator('.trace-table[data-playing]').waitFor({ state: 'detached' });
      await p.locator('#hear-timing').click();
      await p.locator('.trace-table[data-playing=first]').waitFor();
      await p.locator('#compare-beat').press('End');
      assert.equal(await p.locator('.trace-table[data-playing]').count(), 0);
      assert.equal(await p.locator('#row-second b:last-child').innerText(), '88 cr');
      await p.locator('[data-role=buy]').click();
      assert.equal(await p.locator('#row-first b:last-child').innerText(), '86.25 cr');
      assert.equal(await p.locator('#row-second b:last-child').innerText(), '86 cr');
      await p.locator('#compare-beat').fill('16');
      assert.equal(await p.locator('#beat-key').innerText(), 'Key D · wanted K');
      assert.match(await p.locator('#trace-hint').innerText(), /Wrong key/);
      assert.equal(await p.locator('#beat-marks .changed').count(), 0);
      await p.locator('#verify-takes').click();
      assert.ok(await p.locator('#trace').isHidden());
      await p.locator('#verify-takes').click();
      await p.locator('#jump-note').click();
      assert.equal(await p.locator('#compare-beat').inputValue(), '16');
      assert.equal(await p.locator('[data-role=finish]').getAttribute('aria-pressed'), 'true');
      const scan = async () => {
        const findings = await p.evaluate(async () => {
          const value = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
          const result = await axe.run(document, {
            runOnly: { type: 'tag', values: value },
            resultTypes: ['violations'],
          });
          return result.violations.map((row) => [row.id, row.nodes.slice(0, 4).map((n) => n.target)]);
        });
        assert.deepEqual(findings, []);
      };
      for (const lang of ['en', 'id']) {
        await p.locator('[data-lang=' + lang + ']').click();
        assert.equal(await p.locator('html').getAttribute('lang'), lang);
        for (const width of [
          320, 360, 390, 465, 560, 745, 768, 926, 958, 1000, 1160, 1280, 1440, 1920,
        ]) {
          await p.setViewportSize({ width, height: 827 });
          const extent = await p.evaluate(() =>
            Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
          );
          assert.equal(extent, width, 'Unexpected page width for ' + lang);
        }
        await p.setViewportSize({ width: lang === 'en' ? 1280 : 390, height: 848 });
        await scan();
        const expected = lang === 'id';
        const values = ['36.93 ms', '99.16 ms', '308.78 ms', '500 ms'];
        assert.deepEqual(
          await p.locator('.rollup-chart dd').allTextContents(),
          values.map((value) => (expected ? value.replace('.', ',') : value)),
        );
        assert.match(
          await p.locator('#rollup-median').innerText(),
          expected ? /36,93 ms/ : /36\.93 ms/,
        );
        assert.match(await p.locator('#rollup-count').innerText(), /64\/64.*500 ms/);
        assert.match(
          await p.locator('#rollup-fees').innerText(),
          expected ? /0 lamport$/ : /0 lamports$/,
        );
        assert.equal(await p.locator('#tap-grade').innerText(), '+15 ms · 2/2');
        assert.match(
          await p.locator('#tap-rollup').innerText(),
          expected ? /308,78 ms/ : /308.78 ms/,
        );
        assert.equal(await p.locator('#tap-split').innerText(), '85 cr + 1 cr');
        const deal = p.locator('#deal[open]');
        await p.locator('#hear-deal').click();
        await deal.locator('#deal-play:enabled').waitFor();
        assert.match(await deal.locator('#deal-speed').textContent(), /MagicBlock.*64\/64.*500 ms/);
        assert.equal(await deal.locator('#deal-buyer i[style]').count(), 16);
        assert.equal(await deal.locator('#deal-helper i[style]').count(), 20);
        assert.equal(await deal.locator('#deal-solo b').textContent(), '96 cr');
        assert.equal(await deal.locator('#deal-both b').textContent(), '86 cr');
        assert.equal(await deal.getAttribute('data-mix'), 'solo');
        await deal.locator('#deal-seek').fill('3.55');
        await deal.locator('#deal-both[aria-pressed=true]').waitFor();
        assert.equal(await deal.getAttribute('data-mix'), 'duet');
        assert.match(await deal.locator('#deal-status').textContent(), /10 cr.*85 cr.*1 cr/);
        const at = Number(await deal.locator('#deal-seek').inputValue());
        const isolate = deal.locator('#deal-isolate');
        assert.equal(await isolate.getAttribute('aria-pressed'), 'false');
        await isolate.click();
        assert.equal(await isolate.getAttribute('aria-pressed'), 'true');
        assert.equal(await deal.getAttribute('data-mix'), 'duet');
        await deal.locator('#deal-solo').click();
        assert.equal(await deal.getAttribute('data-mix'), 'solo');
        assert.ok(Number(await deal.locator('#deal-seek').inputValue()) >= at);
        await deal.locator('#deal-play').click();
        await deal.locator('#deal-seek').fill('8.5');
        await deal.locator('#deal-both').click();
        assert.equal(await isolate.getAttribute('aria-pressed'), 'true');
        await isolate.click();
        assert.equal(await isolate.getAttribute('aria-pressed'), 'false');
        assert.equal(await deal.locator('#deal-seek').inputValue(), '8.5');
        await deal.locator('#deal-helper .active').waitFor();
        await scan();
        for (const [width, height] of [
          [320, 568],
          [390, 844],
          [844, 390],
          [1180, 720],
        ]) {
          await p.setViewportSize({ width, height });
          assert.equal(
            await deal.evaluate((el) => el.clientWidth),
            await deal.evaluate((el) => el.scrollWidth),
          );
        }
        await p.setViewportSize({ width: expected ? 390 : 1280, height: 848 });
        await p.keyboard.press('Escape');
        await deal.waitFor({ state: 'hidden' });
        assert.ok(await p.locator('#hear-deal').evaluate((el) => document.activeElement === el));
        const note = p.locator('#one-note');
        await p.locator('#try-beat').click();
        assert.equal(await note.getAttribute('data-source'), 'first');
        assert.equal(
          await note.locator('#note-price').innerText(),
          expected ? '86,25 cr' : '86.25 cr',
        );
        await note.locator('[data-preset=second]').click();
        assert.equal(await note.locator('#note-pass').innerText(), '108 cr');
        assert.equal(await note.locator('#note-price').innerText(), '86 cr');
        assert.equal(
          await note.locator('#note-helper').innerText(),
          expected ? 'Pemain 1 1 cr' : 'Helper 1 cr',
        );
        await note.locator('#note-offset').press('End');
        assert.equal(await note.getAttribute('data-source'), 'practice');
        assert.equal(
          await note.locator('#note-price').innerText(),
          expected ? '86,50 cr' : '86.50 cr',
        );
        await note.locator('#note-offset').fill('0');
        assert.equal(await note.getAttribute('data-grade'), '2');
        assert.equal(await note.locator('[aria-pressed=true]').count(), 0);
        assert.match(
          await note.locator('#note-result').innerText(),
          expected ? /Latihan .*0,25/ : /Practice .*0\.25/,
        );
        await scan();
        for (const width of [320, 360, 390, 508, 844, 1280]) {
          await p.setViewportSize({ width, height: width === 844 ? 390 : 736 });
          assert.ok(await note.evaluate((el) => el.clientWidth === el.scrollWidth));
        }
        await p.setViewportSize({ width: expected ? 390 : 1280, height: 848 });
        await p.keyboard.press('k');
        await p.locator('#one-note[data-counting]').waitFor();
        await p.keyboard.press('Escape');
        await note.waitFor({ state: 'hidden' });
        await p.locator('#try-beat').click();
        assert.ok(await note.locator('#note-offset').isEnabled());
        await note.locator('#note-check').click();
        await p.locator('#compare-beat:focus').waitFor();
        assert.equal(await p.locator('#compare-beat').inputValue(), '16');
        assert.equal(await p.locator('#total').textContent(), '86 cr');
        assert.equal(await p.locator('.still').count(), 8);
        await p.locator('.still').nth(1).click();
        const gallery = p.locator('#screens-dialog[open]');
        await gallery.waitFor();
        await gallery.locator('img').evaluate((el) => el.decode());
        assert.equal(await gallery.locator('img').evaluate((el) => el.naturalWidth), 1440);
        assert.match(await p.locator('#screen-caption').innerText(), /32 .*ETH/);
        await p.keyboard.press('ArrowRight');
        assert.match(await p.locator('#screen-caption').innerText(), /16/);
        await p.keyboard.press('ArrowRight');
        assert.equal(
          await p.locator('#screen-title').innerText(),
          expected ? 'Tawaran' : 'The offer',
        );
        await p.locator('#screen-next').click();
        assert.match(await p.locator('#screen-caption').innerText(), /85/);
        await p.locator('#screen-next').click();
        assert.match(await p.locator('#screen-caption').innerText(), /1:36.*grand piano.*96/);
        await p.keyboard.press('End');
        await p.keyboard.press('ArrowLeft');
        assert.match(
          await p.locator('#screen-caption').innerText(),
          expected ? /garis putus-putus/ : /dashed line/,
        );
        await p.keyboard.press('End');
        await p.locator('#screen-next').click();
        assert.equal(await p.locator('#screen-position').innerText(), '1 / 8');
        await scan();
        await p.keyboard.press('Escape');
        await gallery.waitFor({ state: 'hidden' });
        await p.locator('.sampler').scrollIntoViewIfNeeded();
        await p.locator('[data-key="0"]').focus();
        for (const [i, key] of ['D', 'F', 'J', 'K'].entries()) {
          if (i % 2) await p.locator('[data-key="' + i + '"]').click();
          else await p.keyboard.press(key.toLowerCase());
          assert.match(await p.locator('#try-keys').textContent(), new RegExp('^' + key + ' · '));
        }
        const deck = p.locator('.hero-art');
        await p.locator('#preview-track').click();
        await p.waitForFunction(() => document.querySelector('#sample-a').currentTime > 0.34);
        assert.ok(await deck.evaluate((el) => el.classList.contains('is-playing')));
        await p.locator('#mute').click();
        assert.ok(await p.locator('audio').evaluateAll((mixes) => mixes.every((mix) => mix.muted)));
        await deck.locator('[data-fader]').fill('61');
        assert.ok(
          await p
            .locator('audio')
            .evaluateAll((mixes) =>
              mixes.every((mix) => !mix.muted && Math.abs(mix.volume - Math.pow(0.61, 1.45)) < 0.001),
            ),
        );
        await p.locator('[data-side=pass]').click();
        await p.waitForFunction(() => document.querySelector('#sample-pass').currentTime > 0.58);
        await p.locator('#listen').click();
        await p.locator('#position').fill('15.75');
        assert.equal(await p.locator('#readout-value').textContent(), '88 cr');
        assert.match(await p.locator('#cue').textContent(), /40/);
        await p.locator('#position').fill('6.5');
        await deck.locator('[data-drive=next-record]').click();
        await p.waitForFunction(() => document.querySelector('#sample-buyer').currentTime > 6.58);
        await p.locator('#listen').click();
        await p.locator('#position').fill('15.75');
        assert.equal(await p.locator('#solo-price').textContent(), '96 cr');
        assert.equal(await p.locator('#readout-value').textContent(), '96 cr');
        assert.match(await p.locator('#cue').textContent(), /96 cr.*86 cr/);
        await p.locator('#position').fill('6.5');
        await deck.locator('[data-drive=next-record]').click();
        await p.waitForFunction(() => document.querySelector('#sample-b').currentTime > 6.58);
        assert.ok(await p.locator('#sample-buyer').evaluate((el) => el.paused));
        assert.ok(await p.locator('#sample-pass').evaluate((el) => el.paused));
        await p.locator('#preview-track').click();
        await p.locator('#position').fill('15.75');
        assert.equal(await p.locator('#readout-value').textContent(), '86 cr');
        assert.equal(await p.locator('#paid-price').textContent(), '86 cr');
        assert.equal(await p.locator('#pass-price').textContent(), '108 cr');
        assert.equal(await p.locator('#start-price').textContent(), '128 cr');
        assert.match(await p.locator('#cue').textContent(), /85/);
        assert.equal(await p.locator('.pulses .on').count(), 32);
        await p.locator('#position').press('Home');
        assert.equal(await p.locator('#readout-value').textContent(), '108 cr');
        await scan();
        await p.locator('[data-side=a]').click();
        await p.waitForFunction(() => !document.querySelector('#sample-a').paused);
        await p.locator('#listen').click();
        await p.locator('#position').press('Home');
        assert.match(await p.locator('#readout-value').textContent(), /58/);
      }
      assert.equal(await p.locator('video').count(), 0);
      assert.equal(await p.locator('audio').count(), 4);
      assert.ok(
        await p
          .locator('audio')
          .evaluateAll((mixes) =>
            mixes.every((mix) => mix.paused && Math.abs(mix.duration - 16) < 0.001),
          ),
      );
      await p.locator('#listen').click();
      await p.waitForFunction(() => document.querySelector('#sample-a').currentTime > 0.44);
      const at = await p.locator('#sample-a').evaluate((x) => x.currentTime);
      await p.locator('[data-side=b]').click();
      await p.waitForFunction(
        (last) => document.querySelector('#sample-b').currentTime > last + 0.18,
        at,
      );
      assert.ok(await p.locator('#sample-a').evaluate((x) => x.paused));
      await p.locator('#listen').click();
      await p.locator('#position').fill('9.5');
      assert.equal(await p.locator('#seconds').textContent(), '0:09');
      await p.locator('[data-take=first]').click();
      assert.equal(await p.locator('#total').textContent(), '86,25 cr');
      assert.equal(await p.locator('#reward').textContent(), 'Pemain 1 0,97 cr');
      await p.locator('[data-lang=en]').click();
      assert.equal(await p.locator('#total').textContent(), '86.25 cr');
      assert.equal(await p.locator('#payout').textContent(), 'Seller 85.28 cr');
      assert.equal(await p.locator('#reward').textContent(), 'Helper 0.97 cr');
      await p.locator('#replay').click();
      await p.locator('.sale-story').getByText('86.25', { exact: false }).first().waitFor();
      const chosenTake = p.locator('.local-takes [aria-current=page]');
      assert.equal(await chosenTake.innerText(), 'First take');
      assert.ok((await p.locator('#evidence').textContent()).includes(samples.first.operator));
      await p.locator('.local-takes a', { hasText: 'Final take' }).click();
      await p.locator('.sale-story .story-paid').getByText(/86/).waitFor();
      assert.equal(await chosenTake.innerText(), 'Final take');
      assert.ok((await p.locator('#evidence').textContent()).includes(samples.second.operator));
      await p.locator('.local-takes a', { hasText: 'First take' }).click();
      await p
        .locator('.sale-story .story-paid')
        .getByText(/86\.25/)
        .waitFor();
      await p.getByText('158 signatures checked offline').waitFor();
      await p.locator('[data-stem=reply]').click();
      await p.getByRole('button', { name: 'Pause Helper', exact: true }).waitFor();
      assert.equal(await p.locator('[data-part-label]').textContent(), 'Side B · Helper');
      await p
        .locator('.sale-story .story-paid')
        .getByText(/86\.25/)
        .waitFor();
      await p.locator('[data-do=full-mix]').click();
      await p.locator('[data-do=play-sale]').click();
      await p.locator('[data-side=pass][aria-pressed=true]').waitFor();
      await p.locator('.sale-story [data-do=challenge]').click();
      await p.locator('.ready-card').getByText('Beat 86.25 cr').waitFor();
      await p.goto(src);
      await p.locator('#hear-deal').click();
      await p.locator('#deal-play:enabled').waitFor();
      await p.locator('#deal a[href$="#full"]').click();
      const album = p.locator('.album-sheet[open]');
      await album.locator('[data-lp=toggle]:enabled .icon-play').waitFor();
      assert.equal(await album.locator('[data-lp=seek]').inputValue(), '0');
      await album.locator('[data-cue="96"]').click();
      await album.locator('[data-lp=toggle] .icon-pause').waitFor();
      await album.locator('[data-musician=backing]').click();
      assert.match(await album.locator('.album-version').textContent(), /Would pay 96 cr/);
      await album.locator('[data-lp=close]').click();
      await p.locator('.sale-story').getByText(/86 cr/).first().waitFor();
      await p.goto(src);
      await p.locator('#tap-trail').click();
      await p.locator('#modal[open]').getByText('Helper · Beat 22 / 32').waitFor();
      await p.locator('.proof-budget').getByText('191.22 ms shorter than one 500 ms beat').waitFor();
      await p.getByText('15 ms late', { exact: true }).waitFor();
      await p.getByText('85 + 1 cr', { exact: true }).waitFor();
      await p.goto(src);
      await p.locator('.demo-chain').click();
      await p.getByText('Two scripted guests · Solana devnet').waitFor();
      const sale = proof.recording.sale.payload;
      assert.equal(await p.locator('[data-side=buyer] b').innerText(), '96 cr');
      assert.equal(await p.locator('[data-side=b] b').innerText(), '86 cr');
      assert.equal(await p.locator('.proof-scale b').innerText(), 'Median 36.93 ms');
      const published = await p
        .locator('.copy-edition .devnet-links a')
        .evaluateAll((nodes) => nodes.map((a) => [a.href, a.target, a.rel]));
      assert.deepEqual(
        published,
        [sale.recordDelegation.signature, sale.settlement.observedBase.signature].map((id) => [
          'https://explorer.solana.com/tx/' + id + '?cluster=devnet',
          '_blank',
          'noopener noreferrer',
        ]),
      );
      await p.locator('[data-side=pass]').click();
      const tap = p.locator('.replay-taps');
      await p.locator('#seek').fill('0.25');
      assert.equal(await tap.locator('.replay-grade').innerText(), 'Perfect · −2 cr');
      await p.locator('#seek').fill('0.5');
      assert.equal(await tap.locator('.replay-key.down').innerText(), 'K');
      assert.equal(await tap.locator('.replay-grade').innerText(), 'Wanted J');
      await p.locator('[data-do=inspect-tap]').click();
      const inspector = p.locator('#modal[open]');
      await inspector.getByText('Helper · Beat 02 / 32').waitFor();
      await inspector.locator('summary').click();
      const input = proof.recording.pass.payload.taps[1];
      assert.ok((await inspector.innerText()).includes(input.signature));
      assert.ok((await inspector.innerText()).includes(input.rpcMs + ' ms'));
      await inspector.locator('[data-turn=b]').click();
      assert.ok((await inspector.innerText()).includes(sale.taps[1].signature));
      await inspector.locator('[data-do=close]').click();
      await p.locator('[data-side=b]').click();
      assert.equal(await tap.locator('.replay-grade').innerText(), 'Perfect · −1.38 cr');
      for (const width of [320, 360, 390, 740, 768, 1440]) {
        await p.setViewportSize({ width, height: 810 });
        for (const selector of ['.copy-caption', '.proof-cue', '.proof-scale'])
          assert.ok(await p.locator(selector).evaluate((el) => el.scrollWidth <= el.clientWidth));
      }
      await p.locator('[data-side=a]').click();
      assert.ok(await tap.isHidden());
      assert.equal(await p.locator('.proof-scale b').innerText(), 'Median 36.93 ms');
      await p.locator('[data-do=see-proof]').click();
      await p.locator('#evidence[open]').getByText('158 signatures checked offline').waitFor();
      assert.equal(
        await p.getByRole('link', { name: 'Deployment on Solana Explorer, devnet' }).count(),
        1,
      );
      assert.match(await p.locator('#evidence').innerText(), /MagicBlock Asia validator signed 3/);
      await p.goto(src);
      await p.locator('#race').click();
      await p.locator('.ready-card').getByText('Beat 86 cr').waitFor();
      await p.locator('#stage [data-do=leave]').click();
      await p.locator('.sale-story').waitFor();
      await p.getByText('Two scripted guests · Solana devnet').waitFor();
      for (const file of ['Afterglow.png', 'Afterglow-Challenge.png']) {
        const prior = await p.locator('.sale-story').elementHandle();
        await p.locator('#open-sleeve').setInputFiles(join(root, 'record', file));
        await p.waitForFunction((node) => !node.isConnected, prior);
        await prior.dispose();
        await p
          .locator('#toast')
          .getByText(/Opened Afterglow/)
          .waitFor();
        await p
          .locator('.sale-story .story-intro')
          .getByText('Two scripted guests · Local validators', { exact: true })
          .waitFor();
        await p.getByText('158 signatures checked offline').waitFor();
        assert.equal(await p.locator('.devnet-links').count(), 0);
        assert.equal(await p.locator('.proof-scale').count(), 0);
        await p.locator('.sale-story .story-paid').getByText(/86/).waitFor();
      }
      await p.locator('.friend-invite').getByRole('button', { name: 'Beat 75 cr' }).click();
      await p.locator('.ready-card').getByText('Beat 75 cr').waitFor();
      await p.locator('#stage [data-do=leave]').click();
      await p.locator('.sale-story').getByRole('button', { name: 'Beat 86 cr' }).waitFor();
      assert.deepEqual(external, []);
      assert.deepEqual(errors, []);
      t.diagnostic(
        '316 local and 158 devnet signatures checked in the browser. 54 responsive checks, four mixes, a live duet comparison, the full song, ten accessibility scans, zero external requests.',
      );
    },
  );
