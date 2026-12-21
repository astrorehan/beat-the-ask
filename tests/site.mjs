// Exercise the static build with its real URL rewrites, without contacting
// the shared shop or starting a local server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(
  process.env.BTA_SITE || fileURLToPath(new URL('../dist/site/', import.meta.url)),
);
const origin = 'https://demo.invalid';

test('the public demo links both languages to the recorded sale and keeps practice separate', async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() !== 'GET' || url.origin !== origin || url.pathname.startsWith('/api/')) {
      errors.push(req.url());
      return route.abort();
    }
    return route.fulfill({ path: join(root, url.pathname === '/' ? 'index.html' : url.pathname) });
  });
  for (const lang of ['en', 'id']) {
    const home = origin + '/?lang=' + lang;
    await page.goto(home);
    await page
      .locator('#rollup-count')
      .getByText(/64\/64/)
      .waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    assert.equal(
      await page.locator('#open-store').getAttribute('href'),
      'https://beat-the-ask.astro.ai.id/',
    );
    assert.equal(await page.locator('#open-arcade').getAttribute('href'), '/arcade.html');
    assert.equal(await page.locator('#race').getAttribute('href'), '/devnet.html#challenge');
    assert.equal(await page.locator('#deal-proof').getAttribute('href'), '/devnet.html#proof');
    assert.equal(await page.locator('#tap-trail').getAttribute('href'), '/devnet.html#slowest');
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [820, 820],
      [1280, 720],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      const overflow = await page.evaluate(async () => {
        await document.fonts.ready;
        return [
          ...document.querySelectorAll(
            'body,.bar,.rollup-link,.quick-links,.rollup-chart,.rollup-chart div,.rollup-report,#tap-trail,#follow-token',
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className || el.id || el.tagName);
      });
      assert.deepEqual(overflow, [], lang + ' at ' + width);
    }
    await page.locator('.rollup-link').click();
    assert.equal(page.url(), home + '#devnet');
    await page.locator('#follow-token').click();
    assert.equal(page.url(), home + '#ownership');
    await page.locator('[data-hop="5"]').click();
    assert.match(await page.locator('#own-story').innerText(), /120 cr/);
    await page.locator('.rollup-report').click();
    await page.locator('#evidence[open] .sale-audit').waitFor();
    assert.equal(page.url(), origin + '/devnet.html#proof');
    assert.equal(await page.locator('.audit-bars button').count(), 64);
    await page.goto(home);
    await page.locator('#tap-trail').click();
    const tap = page.locator('#modal[open]');
    await tap.getByText('Helper · Beat 22 / 32').waitFor();
    await tap.getByText('308.78 ms', { exact: true }).waitFor();
    await page.setViewportSize({ width: 1280, height: 720 });
    assert.ok(await tap.evaluate((el) => el.scrollHeight <= el.clientHeight));
    await tap.getByRole('button', { name: 'Play from here' }).click();
    await page.locator('.copy-toggle[aria-label=Pause]:focus').waitFor();
    const transport = await page.locator('.copy-player').boundingBox();
    assert.ok(transport.y >= 0 && transport.y + transport.height <= 720);
  }
  assert.deepEqual(errors, []);
});
