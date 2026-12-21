// End-to-end checks use an isolated in-memory store with the feed disabled.
// External Explorer links are inspected as text and never followed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { openStore, click, modal, closeDialog, dialogClick, title } from './browser.mjs';
import { screenReview } from './screen.mjs';
import { Shop } from '../server/shop.mjs';
import { customer, single } from './customer.mjs';
import { houseCatalog } from '../scripts/arcade.mjs';
import { practiceFragment } from '../web/arcade-link.js';
import { readMusic, readPacket } from '../web/sleeve-file.js';
import { openEdition } from '../web/edition.js';
import { devnetEdition } from '../shared/samples.js';
import proof from '../assets/devnet-proof.json' with { type: 'json' };

const phones = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [428, 926],
  [768, 1024],
  [1280, 720],
];
const mobile = { viewport: { width: 390, height: 844 }, hasTouch: true };
async function checkFit(page, selector, viewport = false) {
  const issues = await page.evaluate(
    ({ selector, viewport }) => {
      const errors = [];
      if (document.documentElement.scrollWidth > innerWidth) errors.push('horizontal scroll');
      for (const el of document.querySelectorAll(selector)) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (r.left < -0.5 || r.right > innerWidth + 0.5 || el.scrollWidth > el.clientWidth + 1)
          errors.push([el.outerHTML.slice(0, 100), r.x, r.right, r.width, el.scrollWidth]);
        if (
          viewport &&
          !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
        )
          errors.push(['blocked', r.x, r.y, el.innerText]);
      }
      return errors;
    },
    { selector, viewport },
  );
  assert.deepEqual(issues, [], JSON.stringify({ size: page.viewportSize(), issues }));
}

test('the shop always offers practice and a recorded duet with no stock, including after a sale', async (t) => {
  const shop = new Shop({ stock: single });
  const buyer = customer(shop);
  buyer.act('join');
  buyer.act('buy', { played: false, expected: 12800 }, 1);
  const {
    page: p,
    url,
    service,
  } = await openStore(t, { shop, context: mobile, query: '/#play-for-less' });
  const before = shop.state().eventId;
  const posts = [];
  service.server.on('request', (req) => {
    if (req.method === 'POST') posts.push(req.url);
  });
  await p.getByText('The shop is sold out').waitFor();
  assert.equal(await p.locator('.ready-card').count(), 0);
  await p.getByRole('link', { name: 'Practice solo' }).waitFor();
  await p.locator('.quick-play [data-instant]').click();
  await p.locator('#stage .ready-card').waitFor();
  assert.equal(p.url(), url + '/arcade.html#play=1');
  await p.keyboard.press('Escape');
  await p.locator('.hero-actions').waitFor();
  assert.equal(await p.locator('[data-card]').count(), 8);
  await p.getByRole('link', { name: 'Back to store' }).click();
  await p.getByRole('link', { name: 'Practice duet' }).click();
  await p.locator('.ready-card').getByText('Finish the duet', { exact: true }).waitFor();
  assert.match(await p.locator('.ready-card').innerText(), /Recorded first part.*Unsigned practice/);
  assert.match(await p.locator('[data-amount]').innerText(), /108 cr/);
  await p.keyboard.press('Escape');
  assert.deepEqual(posts, []);
  assert.equal(shop.state().eventId, before);
  assert.equal(shop.state().records[0].owner, buyer.actor);
});
test('empty and unreachable stores still open the arcade without a guest or signed action', async (t) => {
  const {
    page: p,
    shop,
    url,
  } = await openStore(t, { shop: new Shop({ stock: [] }), context: mobile });
  await p.getByText('The shop is sold out').waitFor();
  await click(p, 'collection');
  await p.getByText('Pick your first record').waitFor();
  await click(p, 'store');
  await click(p, 'devnet-replay');
  const replay = p.frameLocator('#record-drop iframe');
  await replay.locator('[data-do=inspect-tap]').waitFor();
  await p.locator('[data-return-store]').click();
  await p.route('**/api/state', (route) =>
    route.fulfill({ status: 503, json: { error: 'Offline' } }),
  );
  // This deliberately exercises the existing startup error report.
  await p.addInitScript(() => {
    const original = console.error;
    console.error = (e, ...rest) => {
      if (e?.message !== 'Offline') original(e, ...rest);
    };
  });
  await p.goto(url + '/?request=offline');
  await p.getByText('Store unavailable').waitFor();
  await p.locator('.quick-play [data-instant]').tap();
  await p.locator('#stage .ready-card').waitFor();
  assert.equal(shop.state().players.length, 0);
});
test('shared practice only opens validated parts, supports codes and never writes to the shop', async (t) => {
  const { page: p, context, url, shop, service } = await openStore(t, { context: mobile });
  const posts = [];
  service.server.on('request', (req) => {
    if (req.method === 'POST') posts.push(req.url);
  });
  const initial = shop.state().eventId;
  const base = houseCatalog()[2];
  const record = {
    ...base,
    run: { notes: Array(32).fill(0).fill(91, 0, 16) },
    assist: { notes: Array(32).fill(0).fill(91, 0, 20) },
  };
  const part = practiceFragment({ record, turn: 1 });
  const race = practiceFragment({ record, turn: 2 });
  const response = await p.goto(url + '/arcade.html?guest=2' + part);
  assert.match(response.headers()['content-security-policy'], /connect-src 'none'/);
  await p.locator('#stage .ready-card').waitFor();
  assert.match(await p.locator('.ready-card').innerText(), /Shared first part.*Unsigned practice/);
  assert.equal(await p.locator('#track-title').innerText(), 'High Tide');
  assert.match(await p.locator('[data-amount]').innerText(), /96 cr/);
  assert.equal(await p.locator('.personal-best').count(), 0);
  await p.keyboard.press('Escape');
  await click(p, 'library');
  await click(p, 'save-mix');
  const box = modal(p).locator('[data-invite-text]');
  assert.equal(await box.inputValue(), url + '/arcade.html' + part);
  await context.grantPermissions(['clipboard-write', 'clipboard-read'], { origin: url });
  await dialogClick(p, 'copy-invite');
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), url + '/arcade.html' + part);
  await closeDialog(p);
  await click(p, 'open-code');
  const field = modal(p).locator('[data-practice-code]');
  await field.fill(race.slice(1));
  await field.press('Enter');
  await modal(p)
    .getByText(/complete practice link/)
    .waitFor();
  await field.fill(race);
  await field.press('Enter');
  await p.locator('#stage .ready-card').waitFor();
  assert.match(await p.locator('.ready-card').innerText(), /Beat 70 cr/);
  assert.match(await p.locator('[data-rival-price]').innerText(), /92 cr/);
  await p.keyboard.press('Escape');
  await p.goto(url + '/arcade.html#duet=v1.bad');
  await p
    .locator('#toast')
    .getByText(/Invalid practice link/)
    .waitFor();
  assert.ok(await p.locator('#stage').isHidden());
  await p.goto(url + '/arcade.html' + race);
  await p.locator('.ready-card').getByText('Beat 70 cr').waitFor();
  await p.keyboard.press('Escape');
  await click(p, 'library');
  await click(p, 'save-mix');
  assert.equal(await box.inputValue(), url + '/arcade.html' + race);
  const [card] = await Promise.all([p.waitForEvent('download'), dialogClick(p, 'save-arcade-png')]);
  const packet = readPacket(await readFile(await card.path()));
  assert.equal(packet.cut, record.cut);
  assert.equal(packet.turn, 2);
  assert.deepEqual(packet.notes, record.run.notes);
  assert.deepEqual(packet.helper, record.assist.notes);
  assert.deepEqual(posts, []);
  assert.equal(shop.state().eventId, initial);
  assert.equal(shop.state().players.length, 0);
});
test('buyer-only comparison retains the playhead and the devnet inspector exposes each signed beat', async (t) => {
  const { page: p, url, shop } = await openStore(t, { context: mobile, timeout: 11000 });
  const original = shop.state().eventId;
  const audit = screenReview(p, t);
  const edition = devnetEdition(proof);
  const checked = await openEdition(edition);
  await p.goto(url + '/devnet.html');
  const seek = p.locator('#seek');
  await seek.waitFor();
  const mix = (name) => p.locator('[data-sides] [data-side="' + name + '"]');
  await seek.fill('7.25');
  for (const side of ['a', 'buyer', 'b']) {
    await mix(side).click();
    assert.equal(await seek.inputValue(), '7.25');
    assert.equal(
      await p.locator('.voice-row[data-voice]').count(),
      side === 'a' ? 0 : side === 'buyer' ? 1 : 2,
    );
  }
  assert.equal(await mix('buyer').locator('b').innerText(), '96 cr');
  assert.equal(await mix('b').locator('b').innerText(), '86 cr');
  for (const [side, id] of [
    ['pass', edition.links.backing],
    ['b', edition.links.lead],
  ]) {
    await mix(side).click();
    const displayed = await seek.evaluate((slider) =>
      Array.from({ length: 32 }, (_, i) => {
        slider.value = i * 0.5 + 0.1;
        slider.dispatchEvent(new Event('input'));
        const scale = document.querySelector('.proof-scale');
        return [
          scale.querySelector('b').textContent,
          parseFloat(scale.style.getPropertyValue('--duration')),
        ];
      }),
    );
    for (const [i, { proof }] of checked.verified.get(id).check.beats.entries()) {
      assert.equal(displayed[i][0], 'Rollup ' + proof.rpcMs.toFixed(2) + ' ms');
      assert.ok(Math.abs(displayed[i][1] - proof.rpcMs / 5) < 0.001);
    }
  }
  await mix('buyer').click();
  await seek.fill('15.75');
  assert.equal(await p.locator('.proof-scale b').innerText(), 'Median 36.93 ms');
  assert.match(await p.locator('[data-play-price]').innerText(), /What if solo/);
  assert.match(await p.locator('[data-play-price] strong').innerText(), /96 cr/);
  assert.match(await p.locator('.story-paid').innerText(), /86 cr/);
  await seek.fill('5.25');
  await p.evaluate(() => {
    window.mixOrigins = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset, ...rest) {
      if (this.buffer.duration === 16) window.mixOrigins.push(when - offset);
      return start.call(this, when, offset, ...rest);
    };
  });
  await click(p, 'toggle');
  await p.waitForFunction(() => document.querySelector('#seek').valueAsNumber > 5.35);
  await mix('b').click();
  await p.locator('.copy-toggle[aria-label=Pause]').waitFor();
  assert.ok(Number(await seek.inputValue()) >= 5.35);
  for (const side of ['a', 'buyer', 'b']) {
    await mix(side).click();
    await p.locator('.copy-toggle[aria-label=Pause]').waitFor();
  }
  const origins = await p.evaluate(() => window.mixOrigins);
  assert.equal(origins.length, 5);
  assert.ok(Math.max(...origins) - Math.min(...origins) < 0.0001);
  await click(p, 'toggle');
  await mix('pass').click();
  await seek.fill('0.5');
  await p.getByText('Inspect helper tap 02').waitFor();
  // axe cannot resolve the ID of a closed native dialog. Verify the actual
  // control, target and focus handoff before and after opening it.
  const inspect = p.locator('[data-do=inspect-tap]');
  assert.equal(await inspect.getAttribute('aria-haspopup'), 'dialog');
  assert.ok(
    await inspect.evaluate((button) => {
      const target = document.getElementById(button.getAttribute('aria-controls'));
      return target instanceof HTMLDialogElement && !target.open;
    }),
  );
  await inspect.click();
  const sheet = modal(p);
  assert.equal(await sheet.getAttribute('id'), await inspect.getAttribute('aria-controls'));
  assert.ok(
    await sheet
      .locator('[aria-label="Inspect beat"]')
      .evaluate((el) => el === document.activeElement),
  );
  await sheet.getByText('Helper · Beat 02 / 32').waitFor();
  assert.match(await sheet.locator('.proof-note').innerText(), /K · Wrong key/);
  await sheet.locator('summary').click();
  await audit.check('tap signatures and timing');
  for (const [turn, id] of [
    ['pass', edition.links.backing],
    ['b', edition.links.lead],
  ]) {
    await sheet.locator('[data-turn="' + turn + '"]').click();
    const entries = await sheet.evaluate((root) => {
      const selector = root.querySelector('input');
      const results = [];
      for (let n = 1; n <= 32; n++) {
        selector.value = n;
        selector.dispatchEvent(new Event('input', { bubbles: true }));
        results.push([
          root.querySelector('[data-proof-note]').textContent,
          root.querySelector('[data-proof-ids]').textContent,
          root.querySelector('[data-do=receipt]').dataset.receipt,
        ]);
      }
      return results;
    });
    for (const [i, hit] of checked.verified.get(id).check.beats.entries()) {
      const [info, ids, receipt] = entries[i];
      assert.ok(info.includes(hit.proof.rpcMs + ' ms'));
      assert.ok(info.includes(String(hit.proof.slot)));
      assert.ok(ids.includes(hit.proof.transaction));
      assert.ok(ids.includes(hit.proof.guestSignature));
      assert.equal(receipt, id);
    }
  }
  for (const [width, height] of phones) {
    await p.setViewportSize({ width, height });
    await checkFit(p, '.tap-proof,.proof-actions button,.proof-note,.tap-bytes,.proof-seek');
  }
  await dialogClick(p, 'tap-prev');
  await sheet.getByText('Buyer · Beat 31 / 32').waitFor();
  await dialogClick(p, 'hear-tap');
  await p.locator('.copy-toggle[aria-label=Pause]').waitFor();
  await p.waitForFunction(() => document.querySelector('#seek').valueAsNumber >= 15);
  await click(p, 'inspect-tap');
  await p.keyboard.press('Escape');
  assert.equal(await sheet.count(), 0);
  assert.ok(await inspect.evaluate((button) => button === document.activeElement));
  await p.goto(url + '/example.html');
  await p.locator('.copy-player').waitFor();
  assert.equal(await p.locator('[data-do=inspect-tap]').count(), 0);
  assert.equal(shop.state().eventId, original);
  audit.finish();
});
test('shop shortcuts and skippable purchase reveal, signed art, replay and collection fit small screens', async (t) => {
  const { page: p, shop } = await openStore(t, {
    context: { ...mobile, reducedMotion: 'no-preference' },
    timeout: 11000,
  });
  const audit = screenReview(p, t);
  await p.evaluate(() => document.fonts.ready);
  for (const [width, height] of phones) {
    await p.setViewportSize({ width, height });
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await checkFit(p, '.quick-play > *', true);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await click(p, 'buy');
  assert.equal(await p.locator('.purchase-panel').count(), 0);
  await dialogClick(p, 'confirm-buy');
  await title(p, 'It’s yours!');
  await modal(p).locator('.purchase-panel.revealing').waitFor();
  await dialogClick(p, 'skip-reveal');
  assert.equal(await p.locator('.revealing').count(), 0);
  const before = shop.state().eventId;
  await audit.check('confirmed purchase');
  const [art] = await Promise.all([p.waitForEvent('download'), dialogClick(p, 'save-art')]);
  const packet = readMusic(await readFile(await art.path()));
  const checked = await openEdition(packet.edition, shop.authority);
  assert.equal(checked.r.sale.price, 12800);
  assert.equal(checked.r.owner, shop.state().records[0].owner);
  assert.equal(packet.edition.links.latest, shop.state().records[0].proof.sale);
  await dialogClick(p, 'collection');
  const owned = p.locator('.owned-record');
  await owned.getByText(/BTA–001/).waitFor();
  await audit.check('owned sleeve');
  for (const [width, height] of phones) {
    await p.setViewportSize({ width, height });
    await checkFit(p, '.owned-tools button,.owned-record,.owned-details,.owned-art');
  }
  await click(owned, 'open-edition');
  await p.frameLocator('#record-drop iframe').locator('.story-paid').getByText(/128/).waitFor();
  await p.locator('[data-return-store]').click();
  await click(owned, 'share');
  assert.equal(new URL(await modal(p).locator('#share-link').inputValue()).search, '?record=1');
  await closeDialog(p);
  assert.equal(shop.state().eventId, before);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await click(p, 'store');
  await click(p.locator('[data-card="2"]'), 'select');
  await click(p, 'buy');
  await dialogClick(p, 'confirm-buy');
  await title(p, 'It’s yours!');
  assert.equal(await p.locator('.purchase-panel.revealing,[data-do=skip-reveal]').count(), 0);
  await dialogClick(p, 'collection');
  assert.equal(await owned.count(), 2);
  await audit.check('two owned sleeves with motion reduced');
  audit.finish();
});
