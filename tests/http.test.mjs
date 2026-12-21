import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { gzipSync } from 'node:zlib';
import { request } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { Shop } from '../server/shop.mjs';
import { Storage } from '../server/storage.mjs';
import { storefront } from '../server/http.mjs';
import { customer, single, fakeClock } from './customer.mjs';
import { BEAT, LENGTH, price } from '../shared/rules.js';

function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), 'beat-the-ask-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
export async function listen(t, shop, options = {}) {
  const errors = [];
  const service = storefront({ shop, live: false, log: (...args) => errors.push(args), ...options });
  t.after(async () => {
    if (service.server.listening) await service.close();
    assert.deepEqual(errors, []);
  });
  service.server.listen(0, '127.0.0.1');
  await once(service.server, 'listening');
  const url = 'http://127.0.0.1:' + service.server.address().port;
  const get = (path, opts) => fetch(url + path, opts);
  async function post(action, body, status = 200) {
    const response = await get('/api/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: url },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    assert.equal(response.status, status, data.error ?? 'Unexpected HTTP response');
    return data;
  }
  async function act(user, action, params = {}, serial = null, ping) {
    const state = await (await get('/api/state')).json();
    const selected = state.records.find((r) => r.serial === serial);
    if (selected) params = { revision: selected.revision, ...params };
    const intent = { actor: user.actor, action, params, serial, ping };
    const proposal = await post('prepare', intent);
    const signed = user.signIntent({ state, intent, proposal });
    return post('complete', signed);
  }
  async function events() {
    const stop = new AbortController();
    const { body } = await get('/api/events', { signal: stop.signal });
    const stream = body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    async function next() {
      while (!buffer.includes('\n\n')) {
        const { value, done } = await stream.read();
        assert.ok(!done);
        buffer += value;
      }
      const end = buffer.indexOf('\n\n');
      const chunk = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (chunk.startsWith(':')) return next();
      const type = chunk.match(/event: (.*)/)[1];
      return { type, data: JSON.parse(chunk.match(/data: (.*)/)[1]) };
    }
    return { next, stop: () => stop.abort() };
  }
  return { ...service, get, post, act, events, url };
}

test(
  'two subscribers follow the same session, split a sale and persist an actual transferred SPL token',
  { timeout: 16_000 },
  async (t) => {
    const dir = temporary(t),
      clock = fakeClock();
    const newShop = () => new Shop({ storage: new Storage(dir), stock: single, now: () => clock.ms });
    const shop = newShop(),
      a = customer(shop),
      b = customer(shop);
    const { post, get, act, events, close } = await listen(t, shop);
    const first = await events(),
      second = await events();
    const next = async (type = 'state') => {
      const [left, right] = await Promise.all([first.next(), second.next()]);
      assert.deepEqual(left, right);
      assert.equal(left.type, type);
      return left.data;
    };
    assert.equal((await next()).players.length, 0);
    await act(a, 'join');
    assert.equal((await next()).players[0].balance, 38400);
    await act(b, 'join');
    assert.equal((await next()).players[1].balance, 38400);
    async function perform(user, count) {
      const ping = await (await get('/api/time')).json();
      clock.ms += 150;
      const { record } = await act(user, 'start', {}, 1, ping.id);
      assert.equal((await next()).records[0].run.player, user.actor);
      assert.equal(record.run.lagMs, 75);
      for (let i = 0; i < count; i++) {
        clock.ms = record.run.startsAt + i * BEAT + 75;
        const note = user.tap(record, i);
        const updated = await post('tap', note);
        assert.deepEqual(await next('tap'), updated);
        if (i === 0) assert.equal((await post('tap', note, 409)).code, 'Attempt');
      }
      clock.ms = record.run.startsAt + LENGTH;
    }
    await perform(a, 20);
    const pass = await act(a, 'finish', { mode: 1 }, 1);
    assert.equal(pass.record.assist.points, 40);
    assert.equal((await next()).records[0].proof.assist, pass.receipt);
    await perform(b, 16);
    const amount = price(12800, 6400, 40, 32).total;
    const sale = await act(b, 'buy', { expected: amount, played: true }, 1);
    const {
      players,
      records: [record],
    } = await next();
    assert.equal(record.owner, b.actor);
    assert.equal(record.sale.price, 8600);
    assert.equal(players[1].balance, 29800);
    assert.equal(players[0].balance, 38500);
    assert.equal(players[0].royalties, 100);
    assert.equal(record.lead.player, b.actor);
    assert.equal(record.backing.player, a.actor);
    const proof = await (await get('/api/receipts/' + sale.receipt)).json();
    assert.equal(proof.signature, sale.receipt);
    assert.equal(proof.payload.assistReceipt, pass.receipt);
    assert.equal(proof.payload.taps.length, 16);
    assert.equal(proof.payload.snapshot.recordSynced, true);
    await act(b, 'withdrawToken', {}, 1);
    await next();
    await act(b, 'sendToken', { recipient: a.actor }, 1);
    assert.equal((await next()).records[0].externalOwner, a.actor);
    first.stop();
    second.stop();
    await close();
    const restored = newShop();
    assert.equal(restored.state().records[0].externalOwner, a.actor);
    const newA = customer(restored, a.pair);
    newA.act('depositToken', {}, 1);
    assert.equal(newA.record(1).owner, a.actor);
    assert.equal(newA.balance(), 38500);
    assert.equal(restored.state().trades, 1);
    assert.ok(restored.audit());
    assert.deepEqual(restored.storage.receipt(sale.receipt), proof);
    const path = join(dir, 'ledger.json');
    const body = JSON.parse(readFileSync(path, 'utf8'));
    body.payload.records[0].externalOwner = b.actor;
    writeFileSync(path, JSON.stringify(body));
    assert.throws(newShop, /signature/);
  },
);

test('server only serves packaged files and rejects foreign or malformed requests', async (t) => {
  const root = temporary(t);
  writeFileSync(join(root, 'index.html'), '<p>Beat the Ask</p>');
  writeFileSync(join(root, '.not-public.txt'), 'secret');
  const shop = new Shop({ stock: [] });
  const { get, post } = await listen(t, shop, { root });
  const page = await get('/');
  assert.equal(await page.text(), '<p>Beat the Ask</p>');
  assert.match(page.headers.get('Content-Security-Policy'), /default-src 'self'/);
  assert.equal(
    (await get('/', { headers: { 'If-None-Match': page.headers.get('ETag') } })).status,
    304,
  );
  for (const path of [
    '/.not-public.txt',
    '/../server/index.mjs',
    '/api/receipts/invalid',
    '/api/receipts/%2F',
    '/.local/room.json',
  ])
    assert.equal((await get(path)).status, 404);
  const bad = await get('/api/time', { headers: { Origin: 'https://example.com' } });
  assert.equal(bad.status, 403);
  assert.equal((await get('/api/tap', { method: 'POST', body: '{}' })).status, 415);
  assert.equal((await post('tap', {}, 400)).code, 'Input');
  assert.equal((await post('prepare', { value: 'a'.repeat(5000) }, 413)).code, 'Size');
  assert.equal((await post('complete', null, 400)).code, 'JSON');
  assert.equal((await post('complete', { id: 'bad' }, 409)).code, 'Timeout');
  const state = await (await get('/api/state')).json();
  assert.equal(JSON.stringify(state).includes('secretKey'), false);
});

test('static assets stream from disk with private gzip sidecars and shared validators', async (t) => {
  const root = temporary(t);
  const plain = 'Beat the Ask'.repeat(24000);
  const packed = gzipSync(plain);
  writeFileSync(join(root, 'app.js'), plain);
  writeFileSync(join(root, 'app.js.gz'), packed);
  const { get } = await listen(t, new Shop({ stock: [] }), { root });
  const headers = { 'Accept-Encoding': 'gzip' };
  const response = await get('/app.js', { headers });
  assert.equal(response.headers.get('content-encoding'), 'gzip');
  assert.equal(response.headers.get('content-length'), String(packed.length));
  assert.equal(await response.text(), plain);
  const head = await get('/app.js', { method: 'HEAD', headers: { 'Accept-Encoding': 'identity' } });
  assert.equal(head.headers.get('content-length'), String(plain.length));
  assert.equal(head.headers.get('etag'), response.headers.get('etag'));
  assert.equal((await get('/app.js.gz')).status, 404);
  const raw = await get('/app.js', { headers: { 'Accept-Encoding': 'gzip;q=0' } });
  assert.equal(raw.headers.get('content-encoding'), null);
  assert.equal(await raw.text(), plain);
});

test('a reverse proxy must preserve the one configured public host and secure origin', async (t) => {
  const publicOrigin = 'https://records.example';
  const { url } = await listen(t, new Shop({ stock: [] }), { publicOrigin });
  const check = (host, origin) =>
    new Promise((resolve, reject) => {
      const req = request(url + '/api/health', { headers: { host, origin } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end();
    });
  assert.equal(await check('records.example', publicOrigin), 200);
  assert.equal(await check('records.example', 'http://records.example'), 403);
  assert.equal(await check('records.example', 'https://other.example'), 403);
  assert.equal(await check('other.example', publicOrigin), 403);
  assert.equal(await check('other.example', 'https://other.example'), 403);
});

test('subscriptions connect once per active room and close on the last departure', async (t) => {
  const shop = new Shop({ stock: [] });
  let warm = 0,
    cool = 0;
  function subscribe({ onStatus }) {
    warm++;
    onStatus('connecting');
    return () => cool++;
  }
  const service = await listen(t, shop, { live: true, subscribe, graceMs: 5 });
  assert.equal(warm, 0);
  const a = await service.events(),
    b = await service.events();
  assert.equal((await a.next()).data.feed.status, 'offline');
  assert.equal((await a.next()).data.status, 'connecting');
  assert.equal((await b.next()).data.feed.status, 'connecting');
  assert.equal(warm, 1);
  a.stop();
  b.stop();
  for (let n = 0; n < 100 && !cool; n++) await delay(10);
  assert.equal(cool, 1);
  assert.equal(shop.feedState, 'offline');
});
