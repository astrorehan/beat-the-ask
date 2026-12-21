import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FrameAssembler, subscribePrices } from '../server/feeds.mjs';
import { FEEDS, ORACLE } from '../server/instructions.mjs';
import { sample } from './price-sample.mjs';
import { BASE } from '../server/runtime.mjs';
import { Shop } from '../server/shop.mjs';
import { customer, fakeClock } from './customer.mjs';

const at = 1797544600000;
const account = (ms, index) => ({
  owner: ORACLE.toBase58(),
  data: [sample(ms, index).toString('base64'), 'base64'],
});

test('a disconnect after signing but before a live press cannot mint the old tape', () => {
  const time = fakeClock();
  const shop = new Shop({ stock: [], now: () => time.ms });
  const p = customer(shop);
  p.act('join');
  const next = () => {
    time.ms += 500;
    return shop.observe({ ms: time.ms, accounts: FEEDS.map((_, i) => sample(time.ms, i)) });
  };
  for (let i = 0; i < 32; i++) next();
  assert.ok(shop.feed().ready);
  const params = { title: 'Daybreak', asset: 2, artwork: 0, mix: 1, ask: 0, minimum: 0 };
  const prepare = () => p.prepare('press', params);
  const press = prepare();
  const signed = p.signIntent(press);
  const start = shop.eventId;
  shop.feedState = 'reconnecting';
  assert.throws(() => shop.complete(signed), { code: 'Warming' });
  assert.throws(() => shop.complete(signed), { code: 'Timeout' });
  assert.equal(shop.rt.get(press.proposal.mint, BASE), null);
  assert.equal(shop.eventId, start);
  assert.equal(shop.records.size, 0);
  time.ms += 500;
  assert.equal(next().count, 1);
  assert.throws(prepare, { code: 'Warming' });
  for (let i = 1; i < 32; i++) next();
  const old = prepare();
  time.ms += 2401;
  assert.throws(() => shop.complete(p.signIntent(old)), { code: 'Warming' });
  assert.equal(shop.rt.get(old.proposal.mint, BASE), null);
  for (let i = 0; i < 32; i++) next();
  const duplicate = prepare();
  p.act('press', params);
  assert.throws(() => shop.complete(p.signIntent(duplicate)), { code: 'DuplicatePress' });
  assert.equal(shop.rt.get(duplicate.proposal.mint, BASE), null);
  assert.equal(shop.records.size, 1);
  assert.ok(shop.audit());
});

test('feed assembly keeps whole, synchronous quotes in half-second order', () => {
  const stream = new FrameAssembler();
  const input = (i, ms = at, now = ms) => stream.ingest(i, account(ms, i), now);
  for (const missing of [null, {}, 42, [], '', '____', '@'.repeat(10000)]) {
    assert.equal(stream.ingest(0, { ...account(at, 0), data: [missing, 'base64'] }, at), null);
  }
  for (const index of [0.1, -1, undefined, '1', 'constructor', 3]) {
    assert.equal(stream.ingest(index, account(at, 1), at), null);
  }
  assert.equal(stream.ingest(0, account(at, 1), at), null);
  assert.equal(stream.ingest(0, { ...account(at, 0), owner: 'unknown' }, at), null);
  assert.equal(input(0, at, at + 2001), null);
  assert.equal(input(0, at, at - 351), null);
  assert.equal(input(2), null);
  assert.equal(input(1, at + 1), null);
  assert.equal(input(2), null);
  assert.equal(input(0), null);
  const complete = (ms) => ({ ms, accounts: FEEDS.map((_, i) => sample(ms, i)) });
  assert.deepEqual(input(1), complete(at));
  for (const i of [1, 2, 0]) assert.equal(input(i, at + 475), null);
  for (const i of [1, 2]) assert.equal(input(i, at + 950), null);
  assert.deepEqual(input(0, at + 950), complete(at + 950));
  for (const i of [1, 2, 0]) assert.equal(input(i, at + 1000), null);
  for (let n = 0; n < 30; n++) input(2, at + 1500 + n);
  assert.ok(stream.groups.size <= 8);
});

test('a reconnect discards partial triplets and ignores late events on the old socket', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  let current;
  const frames = [],
    states = [];
  class Socket {
    constructor() {
      current = this;
      this.requests = [];
    }
    close() {
      this.closed = true;
    }
    send(text) {
      const req = JSON.parse(text);
      this.requests.push(req);
      this.onmessage({ data: JSON.stringify({ id: req.id, result: req.id + 40 }) });
    }
    feed(i) {
      const params = { subscription: 41 + i, result: { value: account(at, i) } };
      this.onmessage({ data: JSON.stringify({ method: 'accountNotification', params }) });
    }
  }
  let ms = at;
  const stop = subscribePrices({
    WebSocketClass: Socket,
    now: () => ms,
    onFrame: (frame) => frames.push(frame),
    onStatus: (status) => states.push(status),
  });
  const first = current;
  first.onopen();
  assert.equal(first.requests.length, 3);
  for (const data of ['null', '42', 'not-json', '[]', '{}']) first.onmessage({ data });
  first.feed(0);
  first.feed(2);
  first.onclose();
  assert.equal(states.at(-1), 'reconnecting');
  ms += 1000;
  t.mock.timers.tick(1000);
  assert.notEqual(first, current);
  current.onopen();
  first.feed(1);
  current.feed(1);
  assert.equal(frames.length, 0);
  current.feed(0);
  current.feed(2);
  assert.equal(frames.length, 1);
  first.onerror();
  assert.equal(states.at(-1), 'connecting');
  ms += 7000;
  t.mock.timers.tick(1200);
  assert.equal(states.at(-1), 'reconnecting');
  assert.ok(current.closed);
  stop();
  const n = states.length;
  t.mock.timers.tick(60000);
  assert.equal(states.length, n);
});
