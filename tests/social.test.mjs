import { test } from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { houseCatalog } from '../scripts/arcade.mjs';
import { cardData, signedTarget } from '../web/card-data.js';
import { drawCode, shareTarget } from '../web/qr.js';
import { inviteCode } from '../web/read-qr.js';
import { openPractice } from '../web/arcade-link.js';
import { openEdition } from '../web/edition.js';
import { samples } from '../shared/samples.js';
import { review } from '../shared/rules.js';
import trail from '../assets/devnet-ownership.json' with { type: 'json' };

const catalog = houseCatalog();
const here = new URL('https://music.example.org/arcade.html?guest=2&foo=private');
const part = (notes) => ({ notes, points: review(notes).points });
const first = part(Array.from({ length: 32 }, (_, i) => (i < 20 ? 91 : 0)));
const last = part(Array.from({ length: 32 }, (_, i) => (i < 16 ? 91 : 0)));
const entry = { turn: 2, record: { ...catalog[0], assist: first, run: last } };

test('QR links omit private addresses, file paths, credentials, user settings and unexpected paths', () => {
  const { target } = cardData({ entry }, here);
  assert.ok(target.online);
  assert.match(target.value, /^https:\/\/music\.example\.org\/arcade\.html#race=v1\./);
  assert.deepEqual(openPractice(inviteCode(target.value), catalog).record.assist.notes, first.notes);
  for (const addr of [
    'file:///home/name/Arcade.html',
    'https://10.2.3.4:4040/',
    'https://[::1]/',
    'http://127.0.0.1:4173/',
    'https://private.local/',
    'https://lab.localhost/',
    'https://localhost./',
    'https://user@music.example.org/',
    'https://host/foo/secret.html',
    'https://host.lan/',
    'https://abc.invalid/',
    'https://[fd12::1]/',
  ]) {
    const r = shareTarget(target.code, new URL(addr));
    assert.equal(r.online, false, addr);
    assert.equal(r.value, target.code);
  }
  for (const val of [
    'javascript:alert(1)#play=1',
    'file:///a#play=1',
    '#play=9',
    'https://music.example.org/#guest=2',
    'a'.repeat(769),
  ])
    assert.throws(() => inviteCode(val));
});

test('all eight arcade pressings round-trip their own asks, first parts and race goals', () => {
  for (const base of catalog)
    for (const turn of [0, 1, 2]) {
      const source = { record: { ...base, run: last, assist: first }, turn };
      const model = cardData({ entry: source }, here);
      const imported = openPractice(inviteCode(model.target.value), catalog);
      assert.equal(imported.turn, turn);
      assert.deepEqual(imported.record.run.notes, last.notes);
      if (turn === 2) assert.deepEqual(imported.record.assist.notes, first.notes);
      assert.equal(imported.record.ask, base.ask);
      assert.equal(cardData({ entry: imported }, here).goal, model.goal);
    }
  assert.throws(() =>
    cardData(
      { entry, sale: { original: 12800, minimum: 6400, price: 1, score: 32, assistance: 40 } },
      here,
    ),
  );
});

test('the card links the original devnet duet after direct resale and a QR decoder reads the printed modules', async () => {
  const catalogIds = catalog.map((r) => r.cut);
  const purchase = trail.transfers.at(-1);
  const resale = {
    ...trail.edition,
    links: { ...trail.edition.links, latest: purchase.signature },
    receipts: [...trail.edition.receipts, purchase],
  };
  const checked = await openEdition(resale, samples.devnet.operator);
  const card = signedTarget(checked, resale.links, catalogIds);
  assert.ok(card);
  assert.ok(signedTarget(checked, resale.links, []).entry.record.sharedCut);
  const model = cardData({ ...card, cluster: 'devnet' }, here);
  assert.deepEqual(
    [model.goal, model.q.publicPrice, model.q.extra, model.sale.reward, model.resale],
    [8600, 10800, 1000, 100, 12000],
  );
  const qr = new Uint8ClampedArray(352 * 352 * 4);
  const ctx = {
    fillRect(x, y, w, h) {
      const color = this.fillStyle === '#fff' ? 255 : 0;
      for (let j = y; j < y + h; j++)
        for (let i = x; i < x + w; i++) qr.set([color, color, color, 255], 4 * (352 * j + i));
    },
  };
  drawCode(ctx, model.target.value, 0, 0, 352);
  const decoded = jsQR(qr, 352, 352);
  assert.equal(decoded.data, model.target.value);
  const restored = openPractice(inviteCode(decoded.data), catalog);
  assert.deepEqual(restored.record.run.notes, checked.r.lead.notes);
  assert.deepEqual(restored.record.assist.notes, checked.r.backing.notes);
});

import { encodePress, decodePress, guestFormat } from '../web/shared-cut.js';
import { arcadePacket, restoreTake } from '../web/arcade-file.js';
import { practiceFragment } from '../web/arcade-link.js';
import { practiceBase } from '../web/card-data.js';
import daybreak from '../assets/daybreak.json' with { type: 'json' };

test('live Daybreak and custom relistings travel separately from the stock catalog with their exact terms and lanes', async () => {
  const checked = await openEdition(daybreak);
  const cuts = catalog.map((r) => r.cut);
  const stamp = structuredClone(catalog);
  const day = signedTarget(checked, daybreak.links, cuts);
  assert.ok(day.record.sharedCut);
  const guest = cardData({ ...day, cluster: 'local' }, here);
  assert.match(guest.target.code, /^#press=v1\..+\.3$/);
  const fresh = openPractice(guest.target.code, catalog);
  assert.equal(fresh.turn, 3);
  assert.equal(fresh.record.title, 'Daybreak');
  assert.deepEqual(fresh.record.prices, checked.r.prices);
  assert.deepEqual(fresh.record.lanes, checked.r.lanes);
  assert.ok(!('mint' in fresh.record));
  for (const stock of [checked.r, ...catalog])
    for (const turn of [0, 1, 2]) {
      const reprice = practiceBase(
        { ...stock, ask: stock.ask + 100, minimum: stock.minimum + 100 },
        cuts,
      );
      const entry = { record: { ...reprice, run: last, assist: first }, turn };
      const code = practiceFragment(entry);
      assert.ok(code.length < 520);
      const restored = openPractice(code, catalog);
      assert.equal(restored.record.ask, reprice.ask);
      assert.equal(restored.record.minimum, reprice.minimum);
      assert.deepEqual(restored.record.prices, stock.prices);
      assert.equal(arcadePacket(restored).format, guestFormat);
      assert.equal(practiceFragment(restoreTake(arcadePacket(restored), catalog)), code);
      assert.ok(restored.record.sharedCut);
      assert.equal(restored.turn, turn);
    }
  assert.deepEqual(stamp, catalog);
});

test('a practice pressing cannot supply a URL, markup, broken prices, invalid notes, or a catalog identity', () => {
  const r = catalog[0];
  for (const bad of [
    { title: '<b>Fake</b>' },
    { title: 'x'.repeat(25) },
    { title: 'https://a.example' },
    { title: ' f' },
    { ask: 12801 },
    { minimum: 50000 },
    { serial: -1 },
    { firstMs: 0 },
    { prices: [1] },
    { prices: Array(32).fill(0) },
    { mix: 4 },
    { asset: -2 },
    { artwork: 8 },
  ])
    assert.throws(() => encodePress({ ...r, ...bad }));
  const raw = encodePress(r);
  const tag = '#press=v1.' + raw;
  for (const code of [
    tag + '.4',
    tag + '.2',
    tag + '.1.' + 'A'.repeat(43),
    tag + '.3.' + 'A'.repeat(43),
    tag + '.3#race',
    tag + '.3\n',
    tag + '0.3',
    tag + '=.3',
    '#press=v1.' + 'A'.repeat(700) + '.3',
  ])
    assert.throws(() => openPractice(code, catalog));
  assert.throws(() => decodePress(raw.slice(0, -2)));
  assert.notEqual(decodePress(raw, catalog).cut, r.cut);
});
