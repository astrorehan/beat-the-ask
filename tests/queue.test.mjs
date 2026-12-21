import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CrateMix } from '../web/queue.js';

const records = Array.from({ length: 3 }, (_, i) => ({
  serial: [2, 5, 8][i],
  lanes: Array(32).fill(i),
  mix: 0,
  asset: 2,
  lead: { points: i, notes: Array(32).fill(0) },
}));
test('a crate prepares one source on the next 16-second boundary and ends after one cycle', async () => {
  const mix = new CrateMix(records, 5);
  const schedule = [];
  const deck = {
    clock: 10,
    cache: { get: async (data) => data },
    part(pcm, { at, onend }) {
      const source = {
        pcm,
        at,
        onend,
        stop() {
          this.stopped = true;
        },
      };
      schedule.push(source);
      return source;
    },
  };
  const current = { origin: 3, length: 16 };
  await mix.prime(deck, current, () => {});
  assert.equal(schedule.length, 1);
  assert.equal(schedule[0].at, 19);
  assert.equal(mix.current.serial, 5);
  assert.equal(mix.label, '1 / 3');
  assert.equal(mix.advance().part, schedule[0]);
  assert.equal(mix.current.serial, 8);
  await mix.prime(deck, { ...current, origin: 19 }, () => {});
  assert.equal(schedule[1].at, 35);
  assert.equal(mix.advance().record.serial, 2);
  await mix.prime(deck, { ...current, origin: 35 }, () => {});
  assert.equal(schedule.length, 2);
  assert.equal(mix.advance(), undefined);
  assert.equal(mix.step(1).serial, 5);
  assert.equal(mix.step(-1).serial, 2);
});
test('repeat, pause and rapid skips cancel a future source before it can play', async () => {
  const mix = new CrateMix(records, 2);
  let starts = 0,
    stops = 0,
    resolve;
  const deck = {
    clock: 2,
    cache: {
      get: () =>
        new Promise((done) => {
          resolve = done;
        }),
    },
    part() {
      starts++;
      return {
        stop() {
          stops++;
        },
      };
    },
  };
  const parent = { origin: 1, length: 16 };
  const scheduled = mix.prime(deck, parent);
  assert.ok(mix.upcoming);
  mix.step(1);
  resolve({});
  await scheduled;
  assert.equal(starts, 0);
  const next = mix.prime(deck, parent);
  resolve({});
  await next;
  assert.equal(starts, 1);
  await mix.prime(deck, { ...parent, loop: true });
  assert.equal(stops, 1);
  assert.equal(mix.upcoming, null);
  const pending = mix.prime(deck, parent);
  mix.cancel();
  resolve({});
  await pending;
  assert.equal(starts, 1);
  assert.equal(stops, 1);
});
