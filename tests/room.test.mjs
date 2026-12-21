import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { openStage } from '../scripts/devnet/room.mjs';
import { limitStage } from '../server/rpc/stage.mjs';
import { storefront } from '../server/http.mjs';
import { Shop } from '../server/shop.mjs';
import { Room } from '../web/room.js';
import { samples } from '../shared/samples.js';
import { PROGRAM_ID } from '../shared/rules.js';
import { devnetBuild } from '../scripts/devnet/binary.mjs';

test('room activation is opt-in and refuses an arbitrary target, issuer change or mislabeled store', async () => {
  for (const args of [
    [],
    ['--broadcast-devnet'],
    ['--broadcast-devnet', '../../x'],
    ['--rehearse', 'url'],
    ['--mainnet'],
  ])
    await assert.rejects(openStage(args), /No broadcast/);
  const state = {
    cluster: 'devnet',
    program: PROGRAM_ID,
    stage: {},
    operator: 'example',
    binary: devnetBuild.hash,
    validator: samples.devnet.validator,
    records: [],
    feed: { status: 'offline' },
    eventId: 0,
  };
  const live = new Room(true);
  assert.throws(() => new Room().update(state));
  assert.throws(() => live.update({ ...state, binary: 'other' }));
  assert.throws(() => live.update({ ...state, validator: 'other' }));
  live.update(state);
  assert.throws(() => live.update({ ...state, operator: 'changed' }));
  assert.throws(() => live.update({ ...state, cluster: 'local' }));
});

test('room access is private and scoped to a separate API. A room secret is never emitted to the web client', async (t) => {
  const shop = new Shop({ stock: [] });
  let called = 0;
  const concert = {
    code: 'not-for-the-client',
    shop: {
      rt: { cluster: 'devnet' },
      state: () => ({ cluster: 'devnet' }),
      onChange() {},
      prepare: () => {
        called++;
        return { ok: true };
      },
    },
  };
  assert.throws(() => storefront({ shop, concert, publicOrigin: 'https://example.com' }), /private/);
  assert.throws(() => storefront({ shop, concert: { shop: concert.shop } }), /private/);
  const room = storefront({ shop, concert, live: false });
  room.server.listen(0, '127.0.0.1');
  await once(room.server, 'listening');
  t.after(() => room.close());
  const host = 'http://127.0.0.1:' + room.server.address().port;
  const send = (key) =>
    fetch(host + '/concert/api/prepare', {
      method: 'POST',
      headers: { origin: host, 'content-type': 'application/json', 'x-room-code': key },
      body: '{}',
    });
  assert.equal((await send('unknown')).status, 403);
  assert.equal(called, 0);
  assert.equal((await send(concert.code)).status, 200);
  assert.equal(called, 1);
  for (const path of ['/api/room', '/api/state', '/concert/api/state'])
    assert.ok(!(await (await fetch(host + path)).text()).includes(concert.code));
  assert.equal((await (await fetch(host + '/api/state')).json()).cluster, 'local');
});
test('room sponsor rejects transfers and enforces turn and seat limits again at confirmation', async () => {
  const book = { members: [{}] },
    r = { trades: 0, run: { player: 'a', attempted: 0, until: 50 } };
  const guarded = limitStage({
    authorize: (v) => v,
    prepare: (v) => v,
    state: () => ({}),
    entry: (n) => n,
    read: () => r,
    now: () => 1,
    onChange() {},
    authorizeTap: (v) => v,
    queue: (fn) => fn(),
    market: () => book,
    complete() {},
    tap() {},
  });
  for (const action of [
    'gift',
    'press',
    'list',
    'sendToken',
    'withdrawToken',
    'deposit',
    'withdraw',
    'press_archive',
    'buy',
  ])
    await assert.rejects(guarded.prepare({ action, serial: 1, params: {} }), { code: 'Scope' });
  await assert.rejects(
    guarded.prepare({ action: 'buy', actor: 'a', serial: 1, params: { played: true } }),
    { code: 'Score' },
  );
  const join = await guarded.prepare({ action: 'join', serial: null });
  book.members.push({}, {});
  assert.throws(() => guarded.authorize(join), { code: 'Capacity' });
  const pending = await guarded.prepare({ action: 'start', serial: 1 });
  for (let i = 0; i < 4; i++) guarded.authorize(pending);
  assert.throws(() => guarded.authorize(pending), { code: 'Capacity' });
  assert.ok(guarded.authorize({ action: 'finish', params: { mode: 0 }, serial: 1 }));
  const tap = { revision: 2, startsAt: 1, index: 3 };
  assert.equal(guarded.authorizeTap(tap), tap);
  assert.throws(() => guarded.authorizeTap({ ...tap, lane: 3 }), { code: 'Attempt' });
  r.trades = 1;
  assert.throws(() => guarded.authorize(pending), { code: 'Sold' });
  await assert.rejects(
    guarded.queue(async () => {
      throw Error('unknown confirmation');
    }),
    /unknown confirmation/,
  );
  assert.equal(guarded.state().stage.stopped, true);
  await assert.rejects(
    guarded.queue(async () => assert.fail('queued write ran')),
    { code: 'Paused' },
  );
  await assert.rejects(guarded.prepare({ action: 'start', serial: 1 }), { code: 'Paused' });
});
