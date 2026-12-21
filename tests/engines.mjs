// Supplement the Chromium browser suite. Requires a local Playwright
// installation of Firefox and WebKit, incl. the platform shared libraries.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { openStore, click, dialogClick, modal, closeDialog, title } from './browser.mjs';
import { readMusic } from '../web/sleeve-file.js';
import { openEdition } from '../web/edition.js';
import { verifyReceipt } from '../server/verify.mjs';
import { price, BEAT } from '../shared/rules.js';

for (const engine of ['firefox', 'webkit']) {
  test(engine + ' · mobile audio, touch, guest signatures, Side B, export and reload', async (t) => {
    const options = {
      engine,
      timeout: 14000,
      context: { viewport: { width: 390, height: 844 }, hasTouch: true },
    };
    const { page: p, shop } = await openStore(t, options);
    const current = () => shop.state().records[0];
    const stage = p.locator('#stage');
    const shoot = async (name) => {
      const width = await p.evaluate(() => document.body.scrollWidth);
      assert.equal(width, 390);
      if (process.env.BTA_TEST_SHOTS)
        await p.screenshot({
          path: join(process.env.BTA_TEST_SHOTS, engine + '-' + name + '-390.png'),
        });
    };
    await shoot('store');
    t.diagnostic(await p.evaluate(() => navigator.userAgent));
    await click(p, 'profile');
    const persistent = await modal(p).getByText('Saved on this browser').isVisible();
    t.diagnostic('Persistent WebCrypto key · ' + persistent);
    await closeDialog(p);
    await click(p, 'listen');
    await p.waitForFunction(() => document.querySelector('#music-seek')?.valueAsNumber > 0.3);
    await p.locator('.map-toggle').tap();
    await p.locator('.price-tape .current').waitFor();
    await p.locator('.player-toggle').tap();
    await p.locator('#music-seek').fill('5.25');
    assert.ok(
      await p
        .locator('.price-tape i')
        .nth(10)
        .evaluate((slot) => slot.classList.contains('current')),
    );
    assert.match(
      await p.locator('#music-seek').getAttribute('aria-valuetext'),
      /SOL \$[0-9.]+, key [DFJK]/,
    );
    await shoot('preview');
    await click(p, 'stop-music');
    await click(p, 'start');
    await shoot('ready');
    await click(stage, 'begin');
    await p.locator('[data-state=live]').waitFor();
    const r = current();
    const pads = await stage.locator('[data-pad]').evaluateAll((nodes) =>
      nodes.map((el) => {
        const b = el.getBoundingClientRect();
        return [b.x + b.width / 2, b.y + b.height / 2];
      }),
    );
    for (let i = 0; i < 18; i++) {
      const target = r.run.startsAt + BEAT * i;
      await delay(Math.max(0, target - Date.now() - 24));
      await p.touchscreen.tap(...pads[r.lanes[i]]);
    }
    await shoot('live');
    await p.locator('[data-state=offer]').waitFor();
    const score = current().run.points;
    t.diagnostic(score + '/36 · ' + current().tapCount + ' signed inputs');
    assert.ok(score >= 24 && score <= 36);
    await shoot('offer');
    await click(stage, 'buy-take');
    await title(p, 'It’s yours!');
    assert.equal(current().sale.price, price(12800, 6400, 0, score).total);
    const seal = current().proof.sale;
    assert.equal(verifyReceipt(shop.storage.receipt(seal), shop.authority).points, score);
    await dialogClick(p, 'export');
    await title(p, 'Download music');
    const dir = await mkdtemp(join(tmpdir(), 'listening-copy-'));
    t.after(() => rm(dir, { force: true, recursive: true }));
    const download = async (cmd, file) => {
      const [resource] = await Promise.all([p.waitForEvent('download'), dialogClick(p, cmd)]);
      await resource.saveAs(join(dir, file));
    };
    await download('save-png', 'out.png');
    const embedded = readMusic(await readFile(join(dir, 'out.png')));
    assert.equal((await openEdition(embedded.edition, shop.authority)).r.lead.points, score);
    await download('save-player', 'offline.html');
    await closeDialog(p);
    if (persistent) {
      await p.reload();
      await p.locator('.hero [data-do=manage]').waitFor();
    }
    await p.goto(pathToFileURL(join(dir, 'offline.html')).href);
    await p.locator('.copy-player').waitFor();
    await shoot('offline');
    await click(p, 'toggle');
    await p.waitForFunction(() => document.querySelector('#seek')?.valueAsNumber > 0.25);
    await click(p, 'toggle');
    assert.ok(shop.audit());
  });
}
