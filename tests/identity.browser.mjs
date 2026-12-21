import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { build } from 'esbuild';
import { Shop } from '../server/shop.mjs';
import { storefront } from '../server/http.mjs';
import { single } from './customer.mjs';

test('IndexedDB reopens non-exportable guest keys across tabs and signs real actions', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'bta-browser-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  await build({
    entryPoints: ['web/room.js'],
    outfile: join(root, 'room.js'),
    bundle: true,
    platform: 'browser',
    format: 'esm',
    minify: true,
  });
  writeFileSync(join(root, 'index.html'), '<!doctype html><meta charset="utf-8"><title>Test</title>');
  const shop = new Shop({ stock: single });
  const service = storefront({ root, shop, live: false });
  service.server.listen(0, '127.0.0.1');
  await once(service.server, 'listening');
  t.after(() => service.close());
  const url = 'http://127.0.0.1:' + service.server.address().port;
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext();
  const pages = await Promise.all([context.newPage(), context.newPage()]);
  const errors = [];
  for (const page of pages) page.on('pageerror', (err) => errors.push(err.message));
  async function open(page) {
    await page.goto(url);
    const actor = await page.evaluate(async () => {
      const { Room } = await import('/room.js');
      window.room = new Room();
      await window.room.open(1);
      return window.room.actor;
    });
    await page.waitForFunction(() => window.room.linked);
    return actor;
  }
  const [a, b] = pages;
  const [one, alsoOne] = await Promise.all(pages.map(open));
  assert.equal(one, alsoOne);
  assert.equal(shop.state().players.length, 0);
  assert.equal(await a.evaluate(() => window.room.guest.persistent), true);
  const two = await b.evaluate(async () => {
    await window.room.switch(2);
    return window.room.actor;
  });
  assert.notEqual(one, two);
  await Promise.all(pages.map((p) => p.evaluate(() => window.room.enroll())));
  await a.evaluate(() => window.room.act('buy', { played: false, expected: 12800 }, 1));
  await b.waitForFunction((actor) => window.room.record(1).owner === actor, one);
  await a.evaluate((who) => window.room.act('gift', { recipient: who }, 1), two);
  await b.waitForFunction(() => window.room.record(1).owner === window.room.actor);
  assert.equal(await open(a), one);
  const lock = await a.evaluate(async () => {
    const db = await new Promise((resolve) => {
      const r = indexedDB.open('beat-the-ask.v1');
      r.onsuccess = () => resolve(r.result);
    });
    const guest = await new Promise((resolve) => {
      const r = db.transaction('signers').objectStore('signers').get(1);
      r.onsuccess = () => resolve(r.result);
    });
    return [guest.privateKey.type, guest.privateKey.extractable, guest.privateKey.algorithm.name];
  });
  assert.deepEqual(lock, ['private', false, 'Ed25519']);
  assert.equal(shop.state().players.length, 2);
  assert.equal(shop.state().trades, 1);
  assert.deepEqual(errors, []);
});
