import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore, click } from './browser.mjs';

test('the hosted arcade opens a cold catalog without fetching music or shop data', async (t) => {
  const { browser, url, shop } = await openStore(t, { timeout: 11000 });
  const initial = shop.state().eventId;
  for (const [width, height] of [
    [390, 844],
    [1366, 768],
  ]) {
    // Separate contexts prevent a shop request or the other viewport from
    // warming the cache. Include fonts, cover images and CSS backgrounds.
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    p.setDefaultTimeout(12000);
    const assets = [],
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (req) => {
      if (!/^https?:/.test(req.url())) return;
      const path = new URL(req.url());
      if (path.origin !== url || req.method() !== 'GET' || path.pathname.startsWith('/api/'))
        errors.push(req.method() + ' ' + req.url());
      if (path.pathname.startsWith('/music/')) assets.push(path.pathname);
    });
    const response = await p.goto(url + '/arcade.html');
    assert.match(response.headers()['content-security-policy'], /connect-src 'none'/);
    assert.match(response.headers()['content-security-policy'], /frame-ancestors 'none'/);
    await p.locator('.hero-actions').waitFor();
    await p.waitForLoadState('networkidle');
    const data = await p.evaluate(async () => {
      await document.fonts.ready;
      const files = [
        ...performance.getEntriesByType('navigation'),
        ...performance.getEntriesByType('resource'),
      ].filter((r) => r.name.startsWith(location.origin + '/'));
      const body = files.reduce((sum, r) => sum + r.encodedBodySize, 0);
      return {
        body,
        requests: files.length,
        embedded: !!document.getElementById('arrangements'),
        failed: [...document.images].filter((n) => n.complete && n.naturalWidth === 0).length,
      };
    });
    t.diagnostic(
      width +
        'px cold catalog · ' +
        data.requests +
        ' resources · ' +
        data.body +
        ' encoded bytes including art and fonts.',
    );
    assert.ok(data.body > 400000 && data.body < 4000000);
    assert.equal(data.embedded, false);
    assert.equal(data.failed, 0);
    assert.deepEqual(assets, []);
    await p.locator('.hero .preview-pill').click();
    await p.waitForFunction(() => document.querySelector('#music-seek')?.valueAsNumber > 0.15);
    assert.deepEqual(assets, ['/music/afterglow.js']);
    await click(p, 'stop-music');
    await p.locator('.track-info [data-do=full-record]').click();
    await p.locator('.album-sheet[open] [data-lp=toggle] .icon-pause').waitFor();
    await p.waitForFunction(() => document.querySelector('[data-lp=seek]')?.valueAsNumber > 0.15);
    assert.deepEqual(assets, ['/music/afterglow.js', '/music/afterglow-full.js']);
    await p.keyboard.press('Escape');
    assert.deepEqual(errors, []);
    await p.close();
  }
  assert.equal(shop.state().eventId, initial);
});
