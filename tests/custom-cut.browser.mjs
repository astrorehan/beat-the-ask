import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { openStore, click, dialogClick, modal, title } from './browser.mjs';
import { recording } from '../audio/catalog.js';

async function download(p, button) {
  const [item] = await Promise.all([p.waitForEvent('download'), button.click()]);
  assert.equal(await item.failure(), null);
  return item;
}

async function wave(p) {
  const save = p.locator('.album-sheet[open] [data-lp=save]:enabled');
  const raw = await readFile(await (await download(p, save)).path());
  assert.equal(raw.length, 24576044);
  return createHash('sha256').update(raw).digest('hex');
}

test('a new player pressing can cancel its long render and print the same stereo master in a disconnected copy', async (t) => {
  const {
    page: p,
    browser,
    shop,
  } = await openStore(t, { timeout: 18000, context: { viewport: { width: 360, height: 740 } } });
  const dir = await mkdtemp(join(tmpdir(), 'bta-studio-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const picked = [];
  p.on('request', (req) => {
    if (req.url().includes('/music/')) picked.push(req.url());
  });
  await click(p, 'press');
  await p.locator('#new-title').fill('Evening Train');
  await p.locator('[data-mix="1"]').click();
  await p.locator('#press-form [type=submit]').click();
  await title(p, 'Freshly pressed');
  const record = shop.state().records.at(-1);
  assert.equal(recording(record), undefined);
  const id = shop.state().eventId;
  await dialogClick(p, 'full-record');
  await p.locator('.album-sheet[open]').waitFor();
  await p.keyboard.press('Escape');
  await title(p, 'Freshly pressed');
  await dialogClick(p, 'full-record');
  const lp = p.locator('.album-sheet[open]');
  await lp.locator('[data-lp=toggle] .icon-pause').waitFor();
  await lp.getByText('Rhodes', { exact: true }).click();
  await p.waitForFunction(() => document.querySelector('[data-lp=seek]').valueAsNumber > 32.1);
  const expected = await wave(p);
  await lp.locator('[data-lp=close]').click();
  await dialogClick(p, 'manage');
  await dialogClick(p, 'export');
  const file = await download(p, modal(p).locator('[data-do=save-player]'));
  const html = join(dir, file.suggestedFilename());
  await file.saveAs(html);
  const offline = await browser.newPage({
    offline: true,
    reducedMotion: 'reduce',
    viewport: { width: 320, height: 600 },
  });
  offline.setDefaultTimeout(18000);
  const errors = [];
  offline.on('request', (r) => {
    if (!/^(file|blob|data):/.test(r.url())) errors.push(r.url());
  });
  offline.on('pageerror', (err) => errors.push(err.message));
  await offline.goto(pathToFileURL(html).href + '#full');
  await offline.locator('.album-sheet[open] [data-lp=toggle]:enabled').waitFor();
  assert.equal(await offline.locator('#album-title').innerText(), 'Evening Train');
  assert.ok(await offline.locator('.album-sheet[open] [data-lp=toggle] .icon-play').isVisible());
  assert.equal(await wave(offline), expected);
  await offline.keyboard.press('Escape');
  await offline.locator('#copy-title').waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual(picked, []);
  assert.equal(shop.state().eventId, id);
  t.diagnostic('New pressing · 128 seconds · 24,576,044 bytes · same offline WAV digest ' + expected);
  await offline.close();
});
