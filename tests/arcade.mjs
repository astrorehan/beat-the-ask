// Exercise the exact deliverable or a temporary copy built from source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm, mkdtemp, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium, firefox, webkit } from 'playwright';
import { arcadeDocument } from '../scripts/arcade.mjs';
import { startOfflineRound, modal } from './browser.mjs';
import { screenReview } from './screen.mjs';
import { STOCK } from '../shared/stock.js';
import ARCHIVES from '../assets/recordings.json' with { type: 'json' };
import { KEYS, BEAT, price, credits, chart, review } from '../shared/rules.js';
import { readPacket, readMusic } from '../web/sleeve-file.js';
const file = process.env.BTA_ARCADE;
const data = file ? await readFile(resolve(file)) : await arcadeDocument();
const captures = process.env.BTA_TEST_SHOTS;
if (captures) await mkdir(captures, { recursive: true });
const engines = process.env.BTA_KIT_ENGINES?.split(',') ?? ['chromium'];
for (const name of engines)
  test(name + ' · offline duet, re-openable takes, race, MIDI and WAV', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'arcade-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const page = join(dir, 'Beat the Ask – offline #8.html');
    await writeFile(page, data);
    const bin = name === 'webkit' && process.env.BTA_TEST_WEBKIT;
    const b = await { chromium, firefox, webkit }[name].launch(bin ? { executablePath: bin } : {});
    t.after(() => b.close());
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      hasTouch: true,
      offline: true,
      reducedMotion: 'reduce',
    });
    const issues = [];
    const stage = p.locator('#stage'),
      player = p.locator('#player');
    const button = (cmd) => p.locator('[data-do="' + cmd + '"]:visible').first();
    const click = (cmd) => button(cmd).click();
    const snap = async (label, w) => {
      if (captures)
        await p.screenshot({
          path: join(captures, name + '-arcade-' + label + '-' + w + '.jpg'),
          quality: 94,
        });
    };
    const audit = screenReview(p, t);
    const check = async (label) => {
      if (name === 'chromium') await audit.check('arcade ' + label);
    };
    p.on('pageerror', (e) => issues.push(e.message));
    p.on('request', (r) => {
      if (!/^(blob|file|data):/.test(r.url())) issues.push(r.url());
    });
    p.on('console', (c) => {
      if (c.type() === 'error') issues.push(c.text().slice(0, 130));
    });
    p.setDefaultTimeout(12000);
    await p.goto(pathToFileURL(page).href);
    await p.evaluate(() => document.fonts.ready);
    await p.locator('.hero-art img').evaluate((el) => el.decode());
    // Exercise the actual offline CSS images. A missing plate is otherwise
    // easy to overlook because the controls and the music still work.
    const materials = await p.evaluate(async () => {
      const css = getComputedStyle(document.documentElement);
      const keys = Array.from(css).filter((name) => name.startsWith('--packed-'));
      const urls = keys.map((name) => css.getPropertyValue(name).trim());
      const images = await Promise.all(
        urls.map(async (value) => {
          const url = /^url\(["']?([^"')]+)["']?\)$/.exec(value)?.[1];
          if (!url || !/^(blob:|data:image\/webp;base64,)/.test(url)) return false;
          const img = new Image();
          img.src = url;
          await img.decode();
          return img.naturalWidth > 0 && img.naturalHeight > 0;
        }),
      );
      return {
        loaded: images.length > 0 && images.every(Boolean),
        indexed: urls.every((url) => url.includes('blob:')),
        deck: getComputedStyle(document.querySelector('.phono')).backgroundImage !== 'none',
      };
    });
    assert.equal(materials.loaded, true, name + ' offline artwork');
    assert.equal(materials.deck, true, name + ' turntable');
    if (name === 'chromium') assert.equal(materials.indexed, true, 'short CSS URLs during play');
    assert.equal(await p.locator('.card').count(), 8);
    assert.equal(await p.locator('[data-do=buy]').count(), 0);
    await check('catalog');
    await snap('catalog', 1440);
    for (const [index, [name]] of STOCK.entries()) {
      assert.equal(await p.locator('#record-title').textContent(), name);
      await p.locator('.hero-art img').evaluate((el) => el.decode());
      await p.keyboard.press('ArrowRight');
      await p.locator('.hero[data-id="' + (((index + 1) % 8) + 1) + '"]').waitFor();
    }
    await click('view-crate');
    await p.locator('.rail.expanded').waitFor();
    await click('view-crate');
    await click('play-crate');
    await player.locator('[aria-label="Pause preview"]').waitFor();
    await p.waitForFunction(() => document.querySelector('#music-seek').valueAsNumber > 0.3);
    await click('preview-prices');
    await click('music-toggle');
    await player.locator('#music-seek').fill('6.92');
    assert.match(await p.locator('[data-quote]').innerText(), /^\$58/);
    await check('price preview');
    await click('stop-music');
    await click('how');
    await check('how');
    await p.keyboard.press('f');
    await p.keyboard.press('Escape');
    await click('prefs');
    await modal(p).locator('[data-pref=volume]').fill('61');
    await check('settings');
    await click('close');
    await click('info');
    await check('details');
    await modal(p).locator('#sample').fill('18');
    await click('close');
    await p.keyboard.press('Escape');
    await click('duet');
    await p.getByRole('heading', { name: 'Player 1', exact: true }).waitFor();
    assert.match(await stage.locator('.ready-card p').first().innerText(), /guitar part/i);
    await check('ready');
    const lanes = chart(ARCHIVES[STOCK[0][5]].prices);
    const perform = async (turn, limit) => {
      const start = await startOfflineRound(p, () => click('begin'));
      const pads = await stage.locator('[data-pad]').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return [r.left + r.width / 2, r.top + r.height / 2];
        }),
      );
      for (let i = 0; i < limit; i++) {
        await wait(Math.max(0, start + i * BEAT - Date.now() - (turn === 2 ? 15 : 8)));
        if (turn === 1) await p.keyboard.press(KEYS[lanes[i]].toLowerCase());
        else await p.touchscreen.tap(...pads[lanes[i]]);
      }
      await snap('turn' + turn, p.viewportSize().width);
      await p.locator('[data-state=offer]').waitFor({ timeout: 22000 });
      const n = Number(await p.locator('.result-layout').getAttribute('data-points'));
      assert.ok(n > 0 && n <= limit * 2);
      return n;
    };
    const first = await perform(1, 20);
    assert.equal(
      Number(await p.locator('[data-total]').getAttribute('data-total')),
      price(12800, 6400, 0, first).total,
    );
    await check('handoff');
    await snap('handoff', 1440);
    await p.setViewportSize({ width: 390, height: 844 });
    await snap('handoff', 390);
    await click('save-mix');
    const code = modal(p).locator('[data-invite-text]');
    const duetCode = await code.inputValue();
    assert.match(duetCode, /^#duet=v1\.[0-9a-f]{64}\.[a-zA-Z0-9_-]{43}$/);
    await check('shared first part');
    await click('close');
    await click('handoff');
    await p.getByRole('heading', { name: 'Player 2', exact: true }).waitFor();
    assert.match(await stage.locator('.ready-card p').first().innerText(), /piano part/i);
    const shared = price(12800, 6400, first).publicPrice;
    assert.equal(
      (await p.locator('[data-amount]').innerText()).replace(/\s/g, ''),
      credits(shared) + 'cr',
    );
    const second = await perform(2, 16);
    const outcome = price(12800, 6400, first, second);
    assert.equal(Number(await p.locator('[data-total]').getAttribute('data-total')), outcome.total);
    assert.match(await p.locator('.pass-info').innerText(), /Seller/);
    await check('duet');
    const widths = [
      [320, 640],
      [390, 844],
      [768, 1024],
      [844, 390],
      [1280, 720],
      [1440, 900],
    ];
    for (const [w, h] of widths) {
      await p.setViewportSize({ width: w, height: h });
      await snap('duet', w);
      assert.equal(await p.evaluate(() => document.body.scrollWidth), w);
      assert.equal(await stage.evaluate((el) => el.scrollWidth - el.clientWidth), 0);
    }
    const song = p.locator('.album-sheet[open]');
    await stage.locator('[data-spotlight]').click();
    await song.locator('[data-lp=toggle] .icon-pause').waitFor();
    assert.ok(Number(await song.locator('[data-lp=seek]').inputValue()) >= 96);
    const label = song.locator('.album-version');
    assert.equal(await label.innerText(), 'Practice · Duet ' + credits(outcome.total) + ' cr');
    await song.locator('[data-musician=backing]').click();
    const soloPrice = price(12800, 6400, 0, second).total;
    assert.equal(await label.innerText(), 'Practice · If solo ' + credits(soloPrice) + ' cr');
    await song.locator('[data-lp=close]').click();
    assert.equal(Number(await p.locator('[data-total]').getAttribute('data-total')), outcome.total);
    await p.locator('[data-mix=run]').click();
    await p.locator('[data-mix=run][aria-pressed=true]').waitFor();
    await p.locator('[data-mix=buyer]').click();
    await p.locator('[data-mix=buyer][aria-pressed=true]').waitFor();
    await p.locator('[data-mix=a]').click();
    await p.locator('[data-mix=a][aria-pressed=true]').waitFor();
    await p.locator('[data-mix=a]').click();
    await click('save-mix');
    const raceCode = await code.inputValue();
    assert.match(raceCode, /^#race=v1\.[0-9a-f]{64}\.[a-zA-Z0-9_-]{43}\.[a-zA-Z0-9_-]{43}$/);
    await check('save');
    const download = async (cmd, label = 'Side-B') => {
      const [download] = await Promise.all([p.waitForEvent('download'), click(cmd)]);
      const bytes = await readFile(await download.path());
      assert.ok(download.suggestedFilename().includes('Afterglow-' + label));
      return bytes;
    };
    const midi = await download('mid');
    assert.equal(midi.toString('ascii', 0, 4), 'MThd');
    const wave = await download('wav');
    assert.equal(wave.toString('ascii', 0, 4), 'RIFF');
    assert.ok(wave.length >= 48000 * 2 * 2 * 16);
    const duet = await download('save-arcade-png', 'Arcade-2.png');
    if (captures) await writeFile(join(captures, name + '-duet.png'), duet);
    assert.equal(duet.readUInt32BE(16), 1080);
    assert.equal(duet.readUInt32BE(20), 1080);
    const packet = readPacket(duet);
    assert.equal(packet.turn, 2);
    assert.equal(review(packet.helper).points, first);
    assert.equal(review(packet.notes).points, second);
    assert.throws(() => readMusic(duet), /practice take/);
    await click('close');
    await click('leave');
    await p
      .locator('[data-card="1"] .personal-best')
      .getByText(Math.max(first, second) + ' / 64')
      .waitFor();
    await check('personal best');
    await click('library');
    assert.equal(await p.locator('.saved-take').count(), 2);
    await check('my takes');
    await click('hear-mix');
    await player.locator('[aria-label="Pause preview"]').waitFor();
    await check('listening to duet');
    await p.locator('.saved-take.now-playing .grade-strip .current').first().waitFor();
    assert.equal(await p.locator('.saved-take.now-playing .grade-strip').count(), 2);
    assert.equal(await button('hear-mix').getAttribute('aria-pressed'), 'true');
    await player.locator('[data-side=assist]').click();
    await player.locator('[data-side=assist][aria-pressed=true]').waitFor();
    await click('export');
    await modal(p).getByText('Assist · Player 1').waitFor();
    const assist = await download('mid', 'Assist');
    assert.ok(assist.includes('Side B - Reply') && !assist.includes('Side B - Lead'));
    const firstWave = await download('wav', 'Assist');
    assert.notDeepEqual(assist, midi);
    await click('close');
    await player.locator('[data-side=b]').click();
    await player.locator('[data-side=b][aria-pressed=true]').waitFor();
    for (const [w, h] of widths) {
      await p.setViewportSize({ width: w, height: h });
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w);
      await snap('library', w);
    }
    await click('stop-music');
    await p.locator('.saved-take').last().locator('[data-do=save-mix]').click();
    await modal(p).getByText('First part · Guitar').waitFor();
    const asPlayed = await download('wav');
    assert.ok(firstWave.equals(asPlayed), 'The first guitar take must survive the duet handoff');
    const part = await download('save-arcade-png', 'Arcade-1.png');
    if (captures) await writeFile(join(captures, name + '-first.png'), part);
    assert.equal(readPacket(part).turn, 1);
    assert.deepEqual(readPacket(part).notes, packet.helper);
    await click('close');
    const latest = p.locator('.saved-take').first();
    await latest.locator('[data-do=race-take]').click();
    await p
      .getByRole('heading', { name: 'Beat ' + credits(outcome.total) + ' cr', exact: true })
      .waitFor();
    const rival = p.locator('[data-rival-price]');
    assert.equal((await rival.innerText()).replace(/\s/g, ''), credits(shared) + 'cr');
    assert.equal(await stage.locator('.rival .score-label').innerText(), 'Take #2');
    await check('duet race');
    const third = await perform(3, 23);
    assert.equal(
      Number(await p.locator('[data-total]').getAttribute('data-total')),
      price(12800, 6400, first, third).total,
    );
    assert.match(await p.locator('.pass-info').innerText(), /Take #2/);
    await snap('race-end', 1440);
    assert.equal(
      await p.locator('.summary-heading h2').innerText(),
      third > second ? 'You win!' : third === second ? 'Price matched' : 'Replay wins',
    );
    await click('again');
    await rival.waitFor();
    await p.keyboard.press('Escape');
    await p.locator('.hero').waitFor();
    await click('library');
    assert.equal(await p.locator('.saved-take').count(), 3);
    await p.locator('.saved-take').last().locator('[data-do=race-take]').click();
    assert.equal((await rival.innerText()).replace(/\s/g, ''), '128cr');
    await p.keyboard.press('Escape');
    await p.locator('.hero').waitFor();
    await click('start');
    await p.locator('.ready-card').getByText('Play for less').waitFor();
    await p.keyboard.press('Escape');
    await p.locator('.hero').waitFor();
    await p.reload();
    await click('library');
    await p.locator('.no-takes').waitFor();
    await check('empty');
    await click('open-code');
    await check('practice code entry');
    await modal(p).locator('[data-practice-code]').fill(duetCode);
    await modal(p).locator('button[type=submit]').click();
    await p.locator('.ready-card').getByText('Finish the duet').waitFor();
    assert.equal(
      (await p.locator('[data-amount]').innerText()).replace(/\s/g, ''),
      credits(shared) + 'cr',
    );
    await p.keyboard.press('Escape');
    await p.goto(pathToFileURL(page).href + raceCode);
    await p
      .locator('.ready-card')
      .getByText('Beat ' + credits(outcome.total) + ' cr')
      .waitFor();
    await p.keyboard.press('Escape');
    await p.goto(pathToFileURL(page).href);
    await p.reload();
    await click('library');
    await p.locator('.no-takes').waitFor();
    const load = async (buffer) => {
      const [chooser] = await Promise.all([p.waitForEvent('filechooser'), click('open-take')]);
      await chooser.setFiles({ name: 'Afterglow.png', mimeType: 'image/png', buffer });
    };
    const damaged = Buffer.from(duet);
    damaged[damaged.length - 20] ^= 1;
    await load(damaged);
    await p.getByText(/music data was changed/).waitFor();
    assert.equal(await p.locator('.saved-take').count(), 0);
    await load(duet);
    await latest.getByText(/Imported · Duet/).waitFor();
    await latest.locator('[data-do=save-mix]').click();
    assert.deepEqual(await download('mid'), midi);
    assert.ok(wave.equals(await download('wav')), 'restored duet audio must be identical');
    await click('close');
    await latest.locator('[data-do=race-take]').click();
    await rival.waitFor();
    assert.equal((await rival.innerText()).replace(/\s/g, ''), credits(shared) + 'cr');
    await p.keyboard.press('Escape');
    await p.locator('.hero').waitFor();
    assert.equal(await p.locator('.personal-best').count(), 0);
    await click('library');
    await load(part);
    await latest.getByText(/Imported · First part/).waitFor();
    assert.equal(
      (await latest.locator('.saved-offer b').innerText()).replace(/\s/g, ''),
      credits(shared) + 'cr',
    );
    await check('opened duet and first part');
    await latest.locator('[data-do=finish-part]').click();
    assert.ok(await p.locator('#toast').isHidden(), 'Clear the import confirmation before player 2');
    await p.getByRole('heading', { name: 'Player 2', exact: true }).waitFor();
    assert.equal(
      (await p.locator('[data-amount]').innerText()).replace(/\s/g, ''),
      credits(shared) + 'cr',
    );
    await p.keyboard.press('Escape');
    await p.locator('.hero').waitFor();
    t.diagnostic(
      'Practice points ' +
        first +
        ' + ' +
        second +
        ', paid no credits. Offer ' +
        credits(outcome.total) +
        ' cr, exported ' +
        wave.length +
        ' WAV bytes and ' +
        midi.length +
        ' MIDI bytes.',
    );
    if (name === 'chromium') audit.finish();
    assert.deepEqual(issues, []);
  });
