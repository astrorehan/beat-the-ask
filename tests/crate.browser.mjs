import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore, click, closeDialog, modal } from './browser.mjs';
import { ASSETS, KEYS } from '../shared/rules.js';
import { trace, tracePath } from '../web/market.js';
import { dollars } from '../web/ui.js';
import { noteName, pitch } from '../audio/score.js';

const sizes = [
  [1440, 900],
  [1280, 720],
  [971, 720],
  [768, 1024],
  [694, 834],
  [590, 820],
  [390, 844],
  [375, 667],
  [320, 640],
  [320, 568],
  [506, 440],
  [550, 740],
];
const ids = (p) => p.locator('[data-card]').evaluateAll((els) => els.map((el) => +el.dataset.card));
const waitForDeck = (p, n) => p.locator('.hero[data-id="' + n + '"]').waitFor();

test('the crate follows the selected listing at phone and desktop sizes, including all eight settings', async (t) => {
  const { page: p, shop } = await openStore(t);
  const start = shop.state();
  const ordered = start.records.map((r) => r.serial);
  await p.evaluate(() => document.fonts.ready);
  const issues = [];
  for (const r of start.records) {
    if (r.serial !== 1) await click(p, 'next-record');
    await waitForDeck(p, r.serial);
    const scene = p.locator('.hero-setting');
    assert.equal(Number(await scene.getAttribute('data-scene')), r.artwork);
    await p.locator('.hero-art .sleeve img').evaluate((el) => el.decode());
    assert.equal(
      await p.locator('.on-deck-now [aria-current=true]').getAttribute('data-serial'),
      String(r.serial),
    );
    assert.equal(await p.locator('#record-title').textContent(), r.title);
    assert.equal(
      (await p.locator('.on-deck-now .card-detail').textContent()).trim(),
      ASSETS[r.asset] + '/USD',
    );
    assert.equal(
      await p.locator('.on-deck-now .card-plot path[stroke]').getAttribute('d'),
      tracePath(trace(r.prices, { width: 112, height: 36, margin: 3 })),
    );
    assert.deepEqual(await ids(p), ordered);
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      const mismatches = await p.evaluate(async () => {
        await new Promise((done) => requestAnimationFrame(done));
        const rect = (s) => document.querySelector(s).getBoundingClientRect();
        const issues = [];
        const title = document.querySelector('#record-title');
        const tag = document.querySelector('.edition .deck-id');
        if (tag && tag.offsetHeight > parseFloat(getComputedStyle(tag).lineHeight) * 1.1)
          issues.push('track label wrap');
        if (rect('#record-title').height > parseFloat(getComputedStyle(title).lineHeight) * 1.42)
          issues.push('title wrap');
        if (document.documentElement.scrollWidth !== innerWidth) issues.push('page width');
        for (const node of document.querySelectorAll(
          '.hero-actions button,.pricing,.shelf-head,.masthead,.track-info,.edition,.card-title',
        )) {
          if (node.scrollWidth > node.clientWidth + 1)
            issues.push(node.className + ' content clipped');
        }
        for (const s of [
          '.hero-actions',
          '.hero .preview-pill',
          '.shelf-head',
          '.masthead',
          '#record-title',
        ]) {
          if (rect(s).left < -0.5 || rect(s).right > innerWidth + 0.5) issues.push(s + ' bounds');
        }
        const nav = rect('.nav');
        if (nav.top > innerHeight * 0.55 && rect('.hero-actions').bottom > nav.top)
          issues.push('controls under navigation');
        const text = rect('#record-title'),
          cover = rect('.hero-art .sleeve');
        if (text.right > cover.left && text.bottom > cover.top && text.top < cover.bottom)
          issues.push('cover crosses heading');
        if (rect('.hero-actions').bottom >= innerHeight) issues.push('action below screen');
        return issues;
      });
      if (mismatches.length) issues.push([r.title, width, ...mismatches]);
    }
  }
  assert.deepEqual(issues, []);
  assert.equal(shop.state().eventId, start.eventId);
});

test('filter, expand, swipe, keyboard and preview work without creating an account or spending credits', async (t) => {
  const {
    page: p,
    context,
    shop,
  } = await openStore(t, { context: { viewport: { width: 390, height: 844 }, hasTouch: true } });
  const eventId = shop.state().eventId;
  const client = await context.newCDPSession(p);
  const gesture = (type, x, y) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
  await gesture('touchStart', 240, 142);
  await gesture('touchMove', 175, 145);
  await gesture('touchMove', 98, 150);
  await gesture('touchEnd');
  await waitForDeck(p, 2);
  assert.equal(new URL(p.url()).searchParams.get('record'), '2');
  await p.keyboard.press('ArrowLeft');
  await waitForDeck(p, 1);
  await p.keyboard.press('ArrowLeft');
  await waitForDeck(p, 8);
  await p.keyboard.press('Enter');
  await p.locator('.ready-card').waitFor();
  await p.keyboard.press('Escape');
  await waitForDeck(p, 8);
  await p.locator('.filter [data-market=SOL]').click();
  await waitForDeck(p, 1);
  assert.deepEqual(await ids(p), [1, 4, 7]);
  await click(p, 'view-crate');
  await p.locator('.rail.expanded').waitFor();
  await click(p, 'previous-record');
  await waitForDeck(p, 7);
  await p.locator('.filter [data-market=ETH]').click();
  await waitForDeck(p, 3);
  assert.deepEqual(await ids(p), [3, 6]);
  await p.locator('[data-card="6"] .card-play').click();
  await waitForDeck(p, 6);
  await p.locator('#player .player-toggle[aria-label="Pause preview"]').waitFor();
  assert.equal(await p.locator('.deck-pager').isVisible(), false);
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.locator('.on-deck-now .card-play.is-playing').waitFor();
  await click(p, 'loop');
  const skip = p.locator('#player [data-do=next-preview]');
  await skip.focus();
  await p.keyboard.press('Enter');
  await waitForDeck(p, 3);
  await p.locator('.hero-art.is-playing').waitFor();
  await p.locator('.player-label').getByText('High Tide').waitFor();
  assert.ok(await skip.evaluate((button) => button === document.activeElement));
  await click(p, 'previous-preview');
  await waitForDeck(p, 6);
  await p.locator('.hero-art.is-playing').waitFor();
  await p.locator('.player-label').getByText('Velour').waitFor();
  await p.locator('#music-seek').fill('11.89');
  await p.waitForFunction(
    () =>
      parseFloat(document.querySelector('.hero-art .pickup').style.getPropertyValue('--tracking')) >
      14,
  );
  assert.equal(await p.locator('.loop-toggle').getAttribute('aria-pressed'), 'true');
  await p.setViewportSize({ width: 320, height: 640 });
  await p.waitForFunction(
    () =>
      document.querySelector('.hero-actions').getBoundingClientRect().bottom <=
      document.querySelector('#player').getBoundingClientRect().top,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await click(p, 'stop-music');
  await p.locator('.filter [data-market=all]').click();
  await click(p, 'view-crate');
  await p.locator('.rail:not(.expanded)').waitFor();
  await p.locator('.footer-proof').click();
  await modal(p).waitFor();
  await closeDialog(p);
  assert.equal(shop.state().eventId, eventId);
  assert.equal(shop.state().players.length, 0);
});

test('the guide and buyer challenge can be played straight from the crate without spending', async (t) => {
  const { page: p, shop, service } = await openStore(t);
  const eventId = shop.state().eventId;
  const posts = [];
  service.server.on('request', (req) => {
    if (req.method !== 'GET') posts.push(req.url);
  });
  await click(p, 'how');
  const sheet = modal(p);
  await sheet.locator('.demo-key').first().waitFor();
  await sheet.evaluate((el) => {
    window.keysTried = [];
    el.addEventListener('click', (e) => {
      const pad = e.target.closest('.demo-key');
      if (pad) window.keysTried.push(Number(pad.dataset.lane));
    });
  });
  for (const key of ['d', 'f', 'j', 'k']) await p.keyboard.press(key);
  await sheet.locator('.demo-key').first().click();
  assert.deepEqual(await p.evaluate(() => window.keysTried), [0, 1, 2, 3, 0]);
  await sheet.locator('#price-lab').fill('32');
  assert.match(await sheet.locator('output b').innerText(), /^96/);
  await sheet.locator('[data-do=proof]').click();
  await sheet.getByRole('heading', { name: 'Solana & MagicBlock' }).waitFor();
  assert.match(await sheet.locator('.engine-status').innerText(), /MagicSVM/);
  await closeDialog(p);
  await click(p, 'settings');
  await sheet.locator('[data-pref=volume]').fill('38');
  await sheet.locator('[data-pref=silent]').check();
  await sheet.locator('[data-pref=reduce]').check();
  await sheet.locator('[data-pref=captions]').uncheck();
  await closeDialog(p);
  await click(p, 'race-example');
  const dialog = p.locator('#record-drop');
  const frame = dialog.frameLocator('iframe');
  await frame.locator('.ready-card').getByText('Beat 86 cr').waitFor();
  assert.equal(await dialog.locator('iframe').getAttribute('data-volume'), '38');
  assert.equal(await dialog.locator('iframe').getAttribute('data-captions'), 'false');
  assert.equal(await frame.locator('[data-do=sound]').getAttribute('aria-label'), 'Turn sound on');
  assert.ok(await frame.locator('html').evaluate((el) => el.classList.contains('reduce-motion')));
  await p.keyboard.press('Space');
  await frame.locator('.game-screen[data-state=live]').waitFor();
  await dialog.locator('[data-return-store]').click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await p.evaluate(() => document.activeElement.dataset.do), 'race-example');
  assert.equal(shop.state().eventId, eventId);
  assert.equal(shop.state().players.length, 0);
  assert.deepEqual(posts, []);
});

test('preview controls cycle the collection in shelf order and skip other listings', async (t) => {
  const { page: p } = await openStore(t);
  for (const serial of [1, 3]) {
    if (serial !== 1) await click(p.locator('[data-card="' + serial + '"]'), 'select');
    await click(p, 'buy');
    await click(modal(p), 'confirm-buy');
    await modal(p).getByRole('heading', { name: 'It’s yours!' }).waitFor();
    await closeDialog(p);
  }
  await click(p, 'collection');
  assert.deepEqual(await ids(p), [3, 1]);
  const player = p.locator('#player');
  await click(p.locator('[data-card="3"]'), 'listen');
  await player.waitFor();
  for (const [cmd, id] of [
    ['next-preview', 1],
    ['next-preview', 3],
    ['previous-preview', 1],
  ]) {
    await click(player, cmd);
    await player.locator('[data-do=open-listening][data-serial="' + id + '"]').waitFor();
    await p.locator('[data-card="' + id + '"] .card-play.is-playing').waitFor();
    assert.equal(await p.locator('.card-play.is-playing').count(), 1);
  }
  await click(player, 'open-listening');
  await waitForDeck(p, 1);
  await click(player, 'stop-music');
});

test('Play all follows the chosen market once, leaving inspections and checkout alone', async (t) => {
  const { page: p, shop } = await openStore(t, {
    context: { viewport: { width: 1280, height: 720 } },
  });
  const eventId = shop.state().eventId;
  const player = p.locator('#player');
  const counter = player.locator('.queue-counter span');
  const after = async (label) => {
    await counter.getByText(label, { exact: true }).waitFor();
    await player.locator('.player-toggle[aria-label="Pause preview"]').waitFor();
  };
  const seek = player.locator('#music-seek');
  await p.locator('.filter [data-market=SOL]').click();
  await click(p, 'next-record');
  await waitForDeck(p, 4);
  await click(p, 'play-crate');
  await after('1 / 3');
  assert.equal(await p.locator('.play-crate').getAttribute('data-state'), 'pause');
  assert.ok(
    await p.evaluate(() => {
      const rect = (s) => document.querySelector(s).getBoundingClientRect();
      return (
        rect('.hero-actions').bottom < rect('#player').top &&
        rect('#player').bottom < rect('.shelf-head').top
      );
    }),
  );
  await seek.focus();
  await seek.fill('14.85');
  await after('2 / 3');
  await waitForDeck(p, 7);
  assert.ok(await seek.evaluate((input) => input === document.activeElement));
  await click(p, 'play-crate');
  assert.equal(await p.locator('.play-crate').getAttribute('data-state'), 'resume');
  await seek.fill('14.5');
  await click(p, 'play-crate');
  await click(p, 'buy');
  await modal(p).waitFor();
  const before = await modal(p).innerText();
  await after('3 / 3');
  await waitForDeck(p, 7);
  assert.equal(await modal(p).innerText(), before);
  await closeDialog(p);
  assert.equal(await player.locator('[data-do=open-listening]').getAttribute('data-serial'), '1');
  await seek.fill('15.5');
  await player.waitFor({ state: 'hidden' });
  assert.equal(await p.locator('.play-crate').getAttribute('data-state'), 'play');
  assert.equal(shop.state().eventId, eventId);
  assert.equal(shop.state().players.length, 0);
});

test('preview chart, pressed note and slider follow the same 32 source prices without restarting', async (t) => {
  const { page: p, shop } = await openStore(t);
  const player = p.locator('#player');
  const seek = player.locator('#music-seek');
  const event = shop.state().eventId;
  const first = shop.state().records[0];
  await p.locator('.preview-pill').press('Enter');
  await player.locator('.player-toggle[aria-label="Pause preview"]').waitFor();
  assert.equal(await player.locator('.player-toggle:focus').count(), 1);
  await click(player, 'music-toggle');
  await seek.fill('6.24');
  await click(player, 'preview-prices');
  assert.equal(await seek.inputValue(), '6.24');
  assert.equal(await player.locator('.map-toggle').getAttribute('aria-pressed'), 'true');
  assert.equal(await player.locator('.price-tape i').count(), 32);
  for (const [width, height] of [
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1536, 864],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    const fit = await p.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      return (
        window.scrollY === 0 &&
        box('#top').bottom < box('.hero-art .sleeve').top &&
        box('.hero-actions').bottom < box('#player').top &&
        box('#player').bottom < box('.shelf-head').top &&
        box('#player').bottom <= innerHeight &&
        box('.pricing').top - box('.track-info').bottom >= 12 &&
        box('.hero-actions').top - box('.pricing').bottom >= 14
      );
    });
    assert.ok(fit, 'Keep the offer and preview visible and separate from the crate at ' + width);
  }
  await p.setViewportSize({ width: 320, height: 640 });
  assert.ok(await player.locator('.price-tape').evaluate((el) => el.clientWidth > 120));
  const path = tracePath(trace(first.prices, { width: 640, height: 72, margin: 10 }));
  assert.equal(await player.locator('.price-tape path[stroke]').getAttribute('d'), path);
  for (let i = 0; i < 32; i++) {
    const lane = first.lanes[i];
    const at = (i / 2 + 0.14).toFixed(2);
    await seek.fill(at);
    assert.equal(
      await player.locator('[data-quote]').textContent(),
      dollars(first.prices[i], first.asset),
    );
    assert.equal(
      await player.locator('[data-tone]').textContent(),
      KEYS[lane] + ' ' + noteName(pitch(first.asset, i, lane)),
    );
    assert.ok(
      await player
        .locator('.price-tape i')
        .nth(i)
        .evaluate((el) => el.classList.contains('current')),
    );
    assert.match(await seek.getAttribute('aria-valuetext'), new RegExp('key ' + KEYS[lane]));
  }
  const position = await seek.inputValue();
  await click(player, 'preview-prices');
  assert.equal(await seek.inputValue(), position);
  assert.equal(await player.locator('.wave-done i').count(), 88);
  assert.equal(await player.locator('.player-toggle').getAttribute('aria-label'), 'Play preview');
  await click(player, 'stop-music');
  assert.equal(shop.state().eventId, event);
});

test('the physical deck plays, tracks, seeks, skips and adjusts the same volume as the header', async (t) => {
  const { page: p, shop } = await openStore(t, { context: { hasTouch: true } });
  const start = shop.state().eventId;
  const fader = p.getByRole('slider', { name: 'Deck volume' });
  const onDeck = p.locator('.hero-art');
  const sound = p.locator('.masthead [data-do=sound]');
  const preview = p.locator('#music-seek');
  const drive = (command) => onDeck.locator('[data-drive="' + command + '"]');
  await drive('listen').click();
  await p.locator('.hero-art.is-playing').waitFor();
  await p.waitForFunction(() => document.querySelector('#music-seek').valueAsNumber > 0.17);
  await p.waitForFunction(() => Number(document.querySelector('.phono-meter i').dataset.bars) > 0);
  await fader.focus();
  await p.keyboard.press('Home');
  assert.equal(await fader.inputValue(), '0');
  assert.equal(await sound.getAttribute('aria-label'), 'Turn sound on');
  await p.keyboard.press('ArrowRight');
  assert.equal(await fader.inputValue(), '1');
  assert.equal(await sound.getAttribute('aria-label'), 'Mute sound');
  // Drag along the projected slot in both directions. Filling a range
  // directly cannot catch browsers that lock touch to the horizontal axis.
  const finger = await p.context().newCDPSession(p);
  const handle = async (level) => {
    await fader.fill(String(level));
    const r = await onDeck.locator('.fader span').boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  };
  const high = await handle(88);
  const low = await handle(16);
  for (const [from, to, expected] of [
    [low, high, 88],
    [high, low, 16],
  ]) {
    await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
    await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
    await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.ok(Math.abs(Number(await fader.inputValue()) - expected) < 3);
  }
  await finger.detach();
  await fader.fill('43');
  await drive('sound').click();
  assert.equal(await fader.inputValue(), '0');
  await sound.click();
  assert.equal(await fader.inputValue(), '43');
  await drive('listen').click();
  await p.locator('.hero-art.is-cued:not(.is-playing)').waitFor();
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await preview.fill('3.2');
  const angleTime = () =>
    onDeck
      .locator('.disc-ink')
      .evaluate(
        (disc) => disc.getAnimations().find((a) => a.animationName === 'platter-spin')?.currentTime,
      );
  assert.ok(Math.abs((await angleTime()) - 3200) < 4);
  const rect = await onDeck.locator('.pressing').boundingBox();
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + rect.width * 0.32, y, { steps: 8 });
  await p.locator('.hero-art.scratching').waitFor();
  await p.mouse.up();
  assert.ok(Math.abs(Number(await preview.inputValue()) - 8.32) < 0.1);
  assert.ok(Math.abs((await angleTime()) - Number(await preview.inputValue()) * 1000) < 4);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await angleTime(), undefined);
  const degrees = await p
    .locator('.hero-art .pickup')
    .evaluate((el) => parseFloat(el.style.getPropertyValue('--tracking')));
  assert.ok(degrees > 10 && degrees < 13);
  await waitForDeck(p, 1);
  await onDeck.locator('.sleeve').tap();
  await p.locator('.hero-art.is-playing').waitFor();
  await drive('next-record').tap();
  await waitForDeck(p, 2);
  await p.locator('.hero-art.is-playing').waitFor();
  await p.locator('.player-label').getByText('Low Orbit').waitFor();
  assert.equal(await fader.inputValue(), '43');
  await click(p, 'music-toggle');
  // The full transport must leave the offer playable both while cued
  // and while a different sleeve is on the deck.
  const checkFit = async (width, height) => {
    await p.setViewportSize({ width, height });
    const below = await p.evaluate(async () => {
      await new Promise((done) => requestAnimationFrame(done));
      window.scrollTo({ top: 0, behavior: 'instant' });
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const action = box('.hero-actions');
      return (
        action.bottom + 4 <= box('#player').top &&
        action.bottom + 4 <= innerHeight &&
        box('.track-info button').width >= 24 &&
        [...document.querySelectorAll('.hero-actions button')].every((button) => {
          const r = button.getBoundingClientRect();
          return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        }) &&
        box('.hero-art .on-deck').width > 90 &&
        document.documentElement.scrollWidth === innerWidth
      );
    });
    assert.ok(below, `Offer and deck must remain available at ${width}x${height}`);
  };
  assert.equal(await p.locator('.deck-pager').isVisible(), false);
  const sizes = [
    [320, 568],
    [414, 736],
    [494, 777],
    [516, 840],
    [568, 320],
    [670, 572],
    [750, 900],
    [756, 360],
    [800, 360],
    [812, 375],
  ];
  for (const size of sizes) await checkFit(...size);
  await p.locator('#main').focus();
  await p.keyboard.press('ArrowRight');
  await waitForDeck(p, 3);
  assert.equal(await p.locator('.deck-pager').isVisible(), true);
  await p.locator('.player-label').getByText('Low Orbit').waitFor();
  for (const size of sizes) await checkFit(...size);
  await click(p, 'previous-record');
  await waitForDeck(p, 2);
  await click(p, 'stop-music');
  await drive('previous-record').click();
  await waitForDeck(p, 1);
  assert.equal(await p.locator('#player').isVisible(), false);
  assert.equal(shop.state().eventId, start);
});
