import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Shop } from '../server/shop.mjs';
import { Storage } from '../server/storage.mjs';
import { STOCK } from '../server/ledger.mjs';
import { verifyReceipt } from '../server/verify.mjs';
import { BEAT, LENGTH } from '../shared/rules.js';
import { customer, fakeClock } from './customer.mjs';

function fixture(t, count = 2) {
  const dir = mkdtempSync(join(tmpdir(), 'beat-notes-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const clock = fakeClock();
  const open = () =>
    new Shop({ now: () => clock.ms, storage: new Storage(dir), stock: STOCK.slice(0, count) });
  const shop = open();
  const artists = Array.from({ length: count }, (_, i) => {
    const actor = customer(shop);
    actor.act('join');
    const { record } = actor.act('start', {}, i + 1);
    return { actor, record };
  });
  function strike(i) {
    for (const { actor, record } of artists) {
      clock.ms = record.run.startsAt + i * BEAT;
      shop.tap(actor.tap(record, i));
    }
  }
  const note = (file) => join(dir, 'notes', file);
  const files = () => readdirSync(join(dir, 'notes')).filter((f) => f.endsWith('.json'));
  return { shop, open, note, files, strike, artists, clock };
}

test('interleaved active runs restore every signed note, then continue and settle', (t) => {
  const { shop, open, files, strike, artists, clock } = fixture(t);
  for (let i = 0; i < 8; i++) strike(i);
  assert.equal(files().length, 16);
  const next = open();
  assert.ok(next.audit());
  assert.equal(files().length, 0);
  for (const key of ['latest', 'eventId', 'players', 'records', 'history', 'trades'])
    assert.deepEqual(next.state()[key], shop.state()[key]);
  const [a, b] = artists.map(({ actor }) => customer(next, actor.pair));
  const first = a.record(1);
  clock.ms = first.run.startsAt + BEAT * 8;
  assert.throws(
    () => next.tap(a.tap(first, 7)),
    (e) => e.code === 'Attempt',
  );
  next.tap(a.tap(first, 8));
  assert.equal(files().length, 1);
  clock.ms = first.run.startsAt + LENGTH;
  const result = a.act('finish', { mode: 1 }, 1);
  const proof = verifyReceipt(next.storage.receipt(result.receipt), next.authority);
  assert.equal(proof.points, 18);
  assert.equal(proof.strikes, 9);
  assert.equal(files().length, 0);
  const paid = b.act('buy', { played: true, expected: 13600 }, 2);
  assert.equal(verifyReceipt(next.storage.receipt(paid.receipt), next.authority).points, 16);
  const last = open();
  assert.equal(last.state().records[0].assist.points, 18);
  assert.equal(last.state().records[1].owner, b.actor);
  assert.ok(last.audit());
});

test('a truncated temporary file or old note left after snapshot cleanup cannot apply twice', (t) => {
  const { shop, open, note, files, strike } = fixture(t, 1);
  strike(1);
  const file = files()[0];
  const bytes = readFileSync(note(file));
  shop.persist();
  writeFileSync(note(file), bytes);
  writeFileSync(note('partial.tmp'), '{');
  assert.deepEqual(open().state().records, shop.state().records);
  assert.equal(files().length, 0);
});

test('journal rejects a modified note, a missing interior note and a note from a different signer', (t) => {
  const { open, note, files, strike } = fixture(t, 1);
  const other = fixture(t, 1);
  strike(0);
  strike(1);
  strike(2);
  other.strike(0);
  const [first, second] = files().sort((a, b) => parseInt(a) - parseInt(b));
  const original = readFileSync(note(second));
  const bad = JSON.parse(original);
  bad.payload.transaction.bytes += 'A';
  writeFileSync(note(second), JSON.stringify(bad));
  assert.throws(open, /signature/);
  unlinkSync(note(second));
  assert.throws(open, /missing note/);
  writeFileSync(note(second), original);
  writeFileSync(note(first), readFileSync(other.note(other.files()[0])));
  assert.throws(open, /signature/);
});

test('roster growth between inputs preserves measured compute and actor reservation', (t) => {
  const { shop, artists, strike, clock } = fixture(t, 1);
  strike(0);
  customer(shop).act('join');
  customer(shop).act('join');
  strike(1);
  customer(shop).act('join');
  strike(2);
  customer(shop).act('join');
  const { actor, record } = artists[0];
  clock.ms = record.run.startsAt + LENGTH;
  const id = actor.act('finish', { mode: 1 }, 1).receipt;
  const envelope = shop.storage.receipt(id);
  assert.deepEqual(
    envelope.payload.playbackSeed.roster.map((row) => row.pos),
    [1, 2, 3],
  );
  assert.equal(verifyReceipt(envelope, shop.authority).points, 6);
});
