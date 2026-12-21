import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { openEdition } from '../web/edition.js';
import { verifyReceipt } from '../server/verify.mjs';
import { arrangement, playableAlbum, recording } from '../audio/catalog.js';
import { pressBand } from '../audio/press-band.js';
import { Studio } from '../audio/studio.js';
import { SAMPLES, SAMPLE_RATE, pitch, soundData } from '../audio/score.js';
import { chart } from '../shared/rules.js';
import { midiBytes } from '../audio/midi.js';
import { fullRecord } from '../audio/album.js';
import { waveBytes } from '../audio/wav.js';
import daybreak from '../assets/daybreak.json' with { type: 'json' };

const kit = readFileSync(new URL('../audio/records/instruments.bin', import.meta.url));
const operator = '2YYeur3LbtL6LwUc44WsXcm41FT9JoGbqgrB19EQj9bz';
const fingerprint = (a) => createHash('sha256').update(a).digest('hex');

test('Daybreak is a single local press from a fresh 32-price SOL tape, with the source program replayed', async () => {
  const { r, inputs } = await openEdition(daybreak, operator);
  assert.equal(daybreak.source.cluster, 'local');
  assert.equal(daybreak.receipts.length, 1);
  assert.equal(verifyReceipt(daybreak.receipts[0], operator).action, 'press');
  assert.equal(inputs, 0);
  assert.equal(r.title, 'Daybreak');
  assert.equal(r.asset, 2);
  assert.equal(r.source, 2);
  assert.equal(r.firstMs, Date.parse('2026-12-20T00:24:43.550Z'));
  assert.equal(r.firstMs + r.intervals.at(-1), Date.parse('2026-12-20T00:24:59Z'));
  assert.deepEqual([r.prices[0], r.prices.at(-1)], [6001085343, 6002000100]);
  assert.equal(r.lanes.join(''), '00213213001122330033211221323001');
  assert.deepEqual(r.lanes, chart(r.prices));
  for (let i = 1; i < 32; i++) {
    const step = r.intervals[i] - r.intervals[i - 1];
    assert.ok(step >= 200 && step <= 800);
  }
});

test('each live instrument palette keeps the 32 key events, changes with prices and restores pitch after another cut', async () => {
  const { r } = await openEdition(daybreak, operator);
  const studio = new Studio(kit);
  const clips = new Set();
  const digest = (data) => fingerprint(waveBytes(studio.render(data)));
  for (const mix of [0, 1, 2]) {
    const score = { ...soundData(r), mix };
    const track = arrangement(score);
    assert.equal(recording(score), undefined);
    assert.equal(
      playableAlbum(score, {
        has() {
          throw Error('Unexpected asset lookup.');
        },
      }),
      true,
    );
    const events = [];
    pressBand(score, 2, (kind, midi, t) => {
      if (kind === 'market') events.push([midi, t]);
    });
    assert.deepEqual(
      events,
      score.lanes.map((lane, i) => [pitch(r.asset, i, lane), i * 0.5]),
    );
    const pcm = studio.render(score);
    for (const channel of [pcm.left, pcm.right]) {
      assert.equal(channel.length, SAMPLES);
      assert.ok(Math.abs(channel[0] - channel.at(-1)) < 0.081);
      for (let i = 0; i < 32; i++) {
        const chunk = channel.subarray(i * 24000, (i + 1) * 24000);
        assert.ok(chunk.every((v) => Math.abs(v) < 0.866));
        assert.ok(chunk.some((v) => Math.abs(v) > 0.044));
      }
    }
    const base = fingerprint(waveBytes(pcm));
    clips.add(base);
    const changed = { ...score, lanes: score.lanes.toReversed() };
    assert.notEqual(digest(changed), base);
    assert.equal(digest(score), base);
    const solo = { ...score, lead: Array(32).fill(91) };
    assert.notEqual(digest(solo), base);
    const midi = Buffer.from(midiBytes(solo));
    assert.ok(midi.includes(['Electric guitar', 'Rhodes', 'Soft piano'][mix]));
    assert.ok(midi.includes('Side B - Lead'));
    assert.deepEqual(
      track.parts.map((name) => typeof name),
      ['string', 'string', 'string'],
    );
  }
  assert.equal(clips.size, 3);
});

test('a live cut becomes eight different passages with a complete game section and isolated replies', async () => {
  const { r } = await openEdition(daybreak, operator);
  const studio = new Studio(kit);
  const original = soundData(r);
  const score = { ...original, lead: Array(32).fill(91), backing: Array(32).fill(151) };
  const album = await fullRecord(
    {
      extended: (data) => studio.extended(data),
      get: (data) => studio.render(data),
    },
    score,
  );
  assert.equal(album.duration, 128);
  assert.equal(album.base.left.length, 128 * SAMPLE_RATE);
  const preview = studio.render(original);
  for (const channel of ['left', 'right']) {
    const samples = album.base[channel];
    assert.equal(Math.abs(samples[0]), 0);
    assert.equal(Math.abs(samples.at(-1)), 0);
    const cuts = new Set();
    for (let i = 0; i < 8; i++) {
      const section = samples.subarray(i * SAMPLES, (i + 1) * SAMPLES);
      assert.ok(section.every((v) => Math.abs(v) < 0.866));
      cuts.add(fingerprint(section));
    }
    assert.equal(cuts.size, 8);
    assert.deepEqual(
      samples.subarray(2 * SAMPLES + 80, 3 * SAMPLES - 80),
      preview[channel].subarray(80, -80),
    );
  }
  assert.deepEqual(
    album.layers.map((l) => l.voice),
    ['backing', 'lead', 'backing', 'lead'],
  );
  const exportWav = waveBytes(album.base, album.layers);
  assert.equal(exportWav.length, 24576044);
  assert.notEqual(fingerprint(exportWav), fingerprint(waveBytes(album.base)));
});

test('every price explanation replays the same two-per-lane chart, including ties and cross-bar swaps', async () => {
  const { noteOrigins } = await import('../shared/rules.js');
  let seed = 413;
  const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
  let swaps = 0,
    ties = 0;
  for (let n = 0; n < 1200; n++) {
    const tape = Array.from({ length: 32 }, () => 1 + (next() % (1 + (n % 37))));
    const steps = noteOrigins(tape);
    const raw = steps.map((x) => x.original);
    for (const item of steps) {
      if (item.tied) ties++;
      assert.equal(item.original, (item.rank - 1) >> 1);
      for (const other of item.swaps)
        if (other > item.index) {
          assert.equal(Math.floor(other / 8), Math.floor(item.index / 8));
          assert.ok(steps[other].swaps.includes(item.index));
          const index = item.index;
          assert.equal(raw[index - 1], raw[index]);
          assert.equal(raw[index - 2], raw[index]);
          [raw[index], raw[other]] = [raw[other], raw[index]];
          swaps++;
        }
    }
    assert.deepEqual(
      steps.map((x) => x.lane),
      raw,
    );
    assert.deepEqual(raw, chart(tape));
    for (let i = 0; i < 32; i += 8)
      assert.deepEqual(raw.slice(i, i + 8).sort(), [0, 0, 1, 1, 2, 2, 3, 3]);
  }
  assert.ok(swaps > 20 && ties > 500);
});
