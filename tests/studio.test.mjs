import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { houseCatalog } from '../scripts/arcade.mjs';
import { recording, RECORDINGS } from '../audio/catalog.js';
import { Studio } from '../audio/studio.js';
import { InstrumentBank, playedNote } from '../audio/touch.js';
import { albumScore, fullRecord, guestSpots, playerCue } from '../audio/album.js';
import { mixStory } from '../web/album-mix.js';
import { ALBUM_SAMPLES, MusicLibrary, channels, sampleWindow } from '../audio/library.js';
import { pitch, performance, SAMPLE_RATE, SAMPLES, soloPart, soundData } from '../audio/score.js';
import { waveBytes } from '../audio/wav.js';
import { openEdition } from '../web/edition.js';
import { devnetEdition } from '../shared/samples.js';
import proof from '../assets/devnet-proof.json' with { type: 'json' };
import { arcadePacket, playbackRecord, restoreTake } from '../web/arcade-file.js';
import { canHearPass, partName, takeMix } from '../web/duet.js';

const bank = readFileSync(new URL('../audio/records/instruments.bin', import.meta.url));
const store = houseCatalog();
test('a passed take keeps its exact instrument, timing and pitches across the eight records', () => {
  const guest = (player, count) => ({
    player,
    points: count * 2,
    notes: Array.from({ length: 32 }, (_, i) => (i < count ? 75 + i : 0)),
  });
  const helper = guest('first', 20),
    buyer = guest('second', 16),
    empty = guest(null, 0);
  for (const cut of store) {
    const base = { ...cut, assist: empty, lead: empty, backing: empty };
    const trial = { ...base, run: helper };
    const solo = takeMix(trial, 'run');
    const preview = takeMix(trial, 'pass');
    const later = { ...base, assist: helper, run: buyer };
    const duet = takeMix(later, 'run');
    const passed = soundData(later, 'assist');
    const entry = { record: { ...trial, lead: helper }, turn: 1 };
    const imported = restoreTake(arcadePacket(entry), [base]);
    assert.ok(canHearPass(trial));
    assert.equal(canHearPass(later), false);
    assert.deepEqual(preview, passed);
    assert.deepEqual(albumScore(later), passed);
    assert.deepEqual(albumScore(entry.record, true), passed);
    assert.deepEqual(soundData(playbackRecord(entry), 'b'), passed);
    assert.deepEqual(soundData(playbackRecord(imported), 'b'), passed);
    assert.equal(passed.lead, null);
    assert.deepEqual(
      performance(passed),
      performance(duet).filter((x) => x.second),
    );
    assert.equal(performance(passed).length, 20);
    assert.equal(performance(solo).length, 20);
    assert.ok(performance(solo).every((e) => !e.second));
    const pair = [solo, passed].map((score) => playedNote(recording(cut), performance(score)[0]));
    assert.deepEqual(
      pair.map((x) => x.instrument),
      recording(cut).parts.slice(1),
    );
    assert.notEqual(partName(base), partName(base, true));
    assert.equal(performance(passed)[0].time - performance(solo)[0].time, 125);
    assert.deepEqual(helper, guest('first', 20));
  }
});
const silence = (n = SAMPLES) => ({
  left: new Float32Array(n),
  right: new Float32Array(n),
  sampleRate: SAMPLE_RATE,
});

test('house arrangements belong to a chart through transfers and resale, not to a title or serial', () => {
  assert.equal(RECORDINGS.length, store.length);
  assert.equal(new Set(RECORDINGS.map((r) => r.chart)).size, 8);
  for (const [i, r] of store.entries()) {
    const score = soundData(r);
    const track = recording(score);
    assert.equal(track, RECORDINGS[i]);
    assert.equal(recording({ ...r, title: 'new', ask: 4123, owner: 'other' }), track);
    assert.equal(recording({ ...score, asset: (r.asset + 1) % 3 }), undefined);
    assert.equal(recording({ ...score, mix: (r.mix + 1) % 3 }), undefined);
    assert.equal(recording({ ...score, lanes: score.lanes.toReversed() }), undefined);
    for (const name of track.album ? [track.id, track.id + '-full'] : [track.id]) {
      const bytes = readFileSync(new URL('../audio/records/' + name + '.mp3', import.meta.url));
      assert.equal(bytes.subarray(0, 3).toString(), 'ID3');
    }
  }
  assert.deepEqual(
    [recording(store[0]).feature, recording(store[2]).feature],
    ['Soul vocals', 'Alto sax'],
  );
});

test('gapless and full-frame decoders return the same exact downbeat on short and full recordings', async () => {
  for (const [album, samples, handles, extra] of [
    [false, SAMPLES, 4608, 1536],
    [true, ALBUM_SAMPLES, 0, 1920],
  ]) {
    const expected = samples + 2 * handles;
    for (const count of [expected, expected + extra]) {
      const start = handles + (count === expected ? 0 : 1105);
      assert.deepEqual(sampleWindow(count, album), { start, end: start + samples });
      const wave = new Float32Array(count);
      wave[start] = 0.5;
      wave[start + samples - 1] = -0.125;
      const output = channels(
        { length: count, sampleRate: 48000, numberOfChannels: 2, getChannelData: () => wave },
        album,
      );
      assert.deepEqual(
        [output.left.length, output.left[0], output.right.at(-1)],
        [samples, 0.5, -0.125],
      );
    }
    assert.throws(() => sampleWindow(expected + 1, album));
  }
  const offline = new MusicLibrary({ afterglow: 'YQ==' });
  assert.deepEqual(await offline.read('afterglow'), new Uint8Array([97]));
  for (const name of [
    'constructor',
    '/api/state',
    'afterglow-full',
    '../afterglow',
    'https://example.com',
  ]) {
    assert.equal(offline.has(name), false);
    await assert.rejects(offline.read(name), /unavailable/);
  }
});

test('live and recorded replies use the same sample instrument for every lane and register', () => {
  assert.throws(() => new InstrumentBank(bank.slice(0, -1)), /incomplete/);
  const instruments = new InstrumentBank(bank);
  for (const r of store) {
    const profile = recording(r);
    const score = { ...soundData(r), lead: Array(32).fill(91), backing: Array(32).fill(148) };
    for (const e of performance(score)) {
      const note = playedNote(profile, e);
      assert.equal(note.instrument, profile.parts[e.second ? 2 : 1]);
      assert.equal(note.midi, e.midi);
      const strike = instruments.strike(note.instrument, note.midi, note.length, e.index);
      assert.ok(strike.every(Number.isFinite));
      assert.ok(strike.some((x) => Math.abs(x) > 0.5));
      assert.ok(Math.abs(strike.at(-1)) < 0.02);
    }
  }
});

test('all eight scores keep 32 audible notes and a repeatable, headroom-safe duet', () => {
  const studio = new Studio(bank);
  const placeholder = silence();
  for (const r of store) {
    const score = { ...soundData(r), lead: Array(32).fill(91), backing: Array(32).fill(91) };
    const wave = studio.render(soloPart(score, 'market'));
    for (let index = 0; index < 32; index++) {
      const start = index * 24000;
      const peak = wave.left
        .subarray(start, start + 6000)
        .reduce((a, b) => Math.max(a, Math.abs(b)), 0);
      assert.ok(
        peak > 0.034,
        r.title + ' · ' + index + ' · MIDI ' + pitch(r.asset, index, r.lanes[index]),
      );
    }
    const full = studio.render(score, placeholder);
    assert.equal(full.left.length, SAMPLES);
    for (const channel of [full.left, full.right]) {
      assert.ok(channel.every((x) => Math.abs(x) <= 0.866));
      assert.ok(Math.abs(channel[0] - channel.at(-1)) < 0.075);
    }
    assert.deepEqual(studio.render(score, placeholder), full);
  }
  assert.throws(() => studio.render(soundData(store[0]), silence(2)), /incomplete/);
});

test('long-play guest passages isolate the 20 helper and 16 buyer hits, then restore all 36', async () => {
  const { r } = await openEdition(devnetEdition(proof));
  const input = structuredClone(r);
  const score = albumScore(r);
  const spots = guestSpots(score);
  assert.deepEqual(
    spots.map((s) => [s.start, s.events.length]),
    [
      [48, 20],
      [80, 16],
      [96, 36],
    ],
  );
  assert.deepEqual(spots[2].events, performance(soundData(r, 'b')));
  assert.ok(spots[0].events.every((e) => e.second));
  assert.ok(spots[1].events.every((e) => !e.second));
  const studio = new Studio(bank);
  const cache = {
    library: {
      decode: async (name) => {
        assert.equal(name, 'afterglow-full');
        return silence(ALBUM_SAMPLES);
      },
    },
    get: (data) => studio.render(data),
  };
  const { base, layers } = await fullRecord(cache, score, new AbortController().signal);
  const bytes = waveBytes(base, layers);
  assert.equal(bytes.length, 44 + 4 * ALBUM_SAMPLES);
  assert.deepEqual(r, input);
  const view = new DataView(bytes.buffer);
  assert.deepEqual(
    layers.map(({ voice }) => voice),
    ['backing', 'lead', 'backing', 'lead'],
  );
  for (const part of layers) {
    const spot = spots.find((s) => s.start === Math.floor(part.start));
    for (const event of spot.events.filter((e) => e.second === (part.voice === 'backing'))) {
      const start = Math.round((spot.start + event.time / 1000) * SAMPLE_RATE);
      let peak = 0;
      for (let z = start; z < start + 2400; z++)
        peak = Math.max(peak, Math.abs(view.getInt16(44 + z * 4, true)));
      assert.ok(peak > 750, spot.start + '/' + event.index);
      const offset = start - part.offset;
      assert.ok(part.pcm.left.subarray(offset, offset + 2400).some((v) => Math.abs(v) > 0.022));
    }
    assert.ok(part.pcm.left.every(Number.isFinite));
    assert.equal(Math.abs(part.pcm.left[0]), 0);
    assert.equal(Math.abs(part.pcm.right.at(-1)), 0);
  }
  for (const t of [0, 32, 47, 65, 79, 114, 127])
    assert.ok(bytes.subarray(44 + t * 192000, 44 + (t + 1) * 192000).every((x) => !x));
  assert.equal(r.sale.price, 8600);
  const practice = { ...r, backing: null };
  assert.deepEqual(
    guestSpots(albumScore(practice)).map((s) => s.start),
    [80, 96],
  );
  assert.deepEqual(
    guestSpots(albumScore(practice, true)).map((s) => s.start),
    [48, 96],
  );
  assert.deepEqual(guestSpots(albumScore(store[2])), []);
  assert.throws(() => waveBytes(silence(), layers), /Misaligned/);
});

test('solo price labels require a verified pass and practice always retains its own label', async () => {
  const { r, story } = await openEdition(devnetEdition(proof));
  const score = albumScore(r);
  const labels = mixStory(score, { story });
  assert.match(labels.Solo, /Would pay 96 cr/);
  assert.match(labels.Duet, /Paid 86 cr · Helper earned 1 cr/);
  assert.match(labels['First part'], /108 cr/);
  assert.equal(mixStory(score, {}), null);
  assert.equal(mixStory(score, { story: { ...story, first: null } }), null);
  const single = Array(32).fill(0);
  single[31] = 91;
  const take = { ...score, lead: single };
  const practice = mixStory(take, { practice: true, terms: story });
  assert.match(practice.Duet, /Practice · Duet 106\.63 cr/);
  assert.match(practice.Solo, /Practice · If solo 126 cr/);
  assert.equal(playerCue(take), 110);
  assert.equal(playerCue({ ...take, backing: null }), 94);
  assert.equal(playerCue({ ...take, backing: single, lead: null }), 62);
  assert.equal(playerCue(soundData(r)), 0);
});

test('a simultaneous piano and guitar are summed once in the stereo export', () => {
  const part = (left, right) => ({ offset: 1, pcm: { left, right, sampleRate: SAMPLE_RATE } });
  const keys = part([0.125, -0.2], [-0.16, 0]);
  const guitar = part([0.25, 0.2], [-0.16, 0.25]);
  const little = silence(4);
  const wav = waveBytes(little, [keys, guitar]);
  const pcm = new Int16Array(wav.buffer, 44);
  assert.deepEqual([...pcm], [0, 0, 12288, -10485, 0, 8192, 0, 0]);
  assert.throws(() => waveBytes(little, [keys, part([0.2], [0.1])]), /Misaligned/);
  assert.throws(() => waveBytes(little, [keys, keys, keys]), /Misaligned/);
});

test('the first listen derives its amounts and instrument entries from the public duet alone', async () => {
  const { readDuet } = await import('../showroom/duet.js');
  const signed = devnetEdition(proof);
  const mix = await readDuet(signed);
  assert.deepEqual(
    [mix.inputs, mix.solo, mix.total, mix.saved, mix.seller, mix.helper],
    [64, 9600, 8600, 1000, 8500, 100],
  );
  assert.equal(mix.piano.filter(Boolean).length, 16);
  assert.equal(mix.guitar.filter(Boolean).length, 20);
  assert.equal(mix.confirmedWithinBeat, 64);
  await assert.rejects(readDuet({ ...signed, source: { ...signed.source, cluster: 'local-rpc' } }));
  const changed = structuredClone(signed);
  changed.receipts[1].payload.taps[0].signature = 'x'.repeat(87);
  await assert.rejects(readDuet(changed));
});

test('the editable score names the sampled instruments and assigns General MIDI voices', async () => {
  const { midiBytes } = await import('../audio/midi.js');
  const { r } = await openEdition(devnetEdition(proof));
  const score = soundData(r, 'b');
  for (const [stem, ch, patch, name] of [
    ['market', 0, 28, 'Electric guitar'],
    ['lead', 1, 0, 'Grand piano'],
    ['reply', 2, 27, 'Guitar'],
  ]) {
    const bytes = Buffer.from(midiBytes(soloPart(score, stem)));
    assert.ok(bytes.includes(name));
    assert.ok(bytes.includes(Buffer.from([192 + ch, patch])));
    assert.equal(bytes.readUint16BE(10), 2);
  }
});
