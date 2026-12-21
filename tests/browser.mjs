import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium, firefox, webkit } from 'playwright';
import { packageWeb } from '../scripts/build.mjs';
import { COUNT_IN } from '../shared/rules.js';

// Observe the actual count-in inside the browser. A Playwright action may
// resolve several frames later on a busy machine, shifting every keypress.
export async function startOfflineRound(frame, start, phase = 'live') {
  const stage = frame.locator('#stage');
  await stage.evaluate((root, state) => {
    performance.clearMarks('count-in');
    const watcher = new MutationObserver(() => {
      if (!root.querySelector('[data-state="' + state + '"]')) return;
      performance.mark('count-in');
      watcher.disconnect();
    });
    watcher.observe(root, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
  }, phase);
  await start();
  await stage.locator('[data-state="' + phase + '"]').waitFor();
  return stage.evaluate((_, countIn) => {
    const { startTime } = performance.getEntriesByName('count-in', 'mark')[0];
    return performance.timeOrigin + startTime + countIn;
  }, COUNT_IN);
}

// Even the browser tests use the actual SBF program, transaction codec,
// key store, SSE stream and consent checks. Each test gets a clean ledger.
export async function openStore(t, options = {}) {
  // Offline kit tests use the input helpers on machines without the native VM.
  const { Shop } = await import('../server/shop.mjs');
  const { storefront } = await import('../server/http.mjs');
  const root = await packageWeb();
  const shop = options.shop ?? new Shop();
  const service = storefront({
    root,
    shop,
    live: !!options.subscribe,
    subscribe: options.subscribe,
    demo: options.demo,
    concert: options.concert,
  });
  service.server.listen(0, '127.0.0.1');
  await once(service.server, 'listening');
  t.after(() => service.close());
  const url = 'http://127.0.0.1:' + service.server.address().port;
  const engine = { chromium, firefox, webkit }[options.engine ?? 'chromium'];
  const path = engine === webkit && process.env.BTA_TEST_WEBKIT;
  const browser = await engine.launch({ headless: true, ...(path ? { executablePath: path } : {}) });
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 1320, height: 890 },
    reducedMotion: 'reduce',
    ...options.context,
  });
  const errors = [];
  context.on('page', (page) => {
    page.on('pageerror', (err) => errors.push(err.stack || err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource:')) {
        const { url, lineNumber, columnNumber } = msg.location();
        errors.push(`${msg.text()} at ${url.slice(0, 120)}:${lineNumber}:${columnNumber}`);
        if (process.env.BTA_TRACE) {
          for (const arg of msg.args()) {
            arg
              .evaluate((value) => [
                value?.name,
                value?.message,
                value?.type,
                value?.target?.tagName,
                String(value?.stack ?? '').slice(0, 180),
              ])
              .then((info) => console.log('Console error', info))
              .catch(() => {});
          }
        }
      }
    });
    page.setDefaultTimeout(options.timeout ?? 5500);
  });
  t.after(() => assert.deepEqual(errors, []));
  async function open(search = '') {
    const page = await context.newPage();
    await page.goto(url + search);
    await page.locator('#top .masthead').waitFor();
    return page;
  }
  return { url, shop, service, browser, context, open, page: await open(options.query) };
}
export const modal = (page) => page.locator('#modal[open]');
export const action = (root, name) => root.locator('[data-do="' + name + '"]').first();
export const click = (root, name) => action(root, name).click();
export const dialogClick = (p, name) => click(modal(p), name);
export const closeDialog = (p) => dialogClick(p, 'close');
export const title = (p, name) => modal(p).getByRole('heading', { name, exact: true }).waitFor();
export const submit = (p) => modal(p).locator('button[type=submit]').click();
export const saved = (p) => p.locator('[data-balance]').first().innerText();
