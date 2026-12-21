import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_RATE,
  SAMPLES,
  answer,
  pitch,
  keepCut,
  performance,
  songKey,
  soundData,
  soloPart,
} from '../audio/score.js';
import { midiBytes } from '../audio/midi.js';
import { PrintRack, validateSong } from '../audio/mix.js';
import { waveBytes } from '../audio/wav.js';
import { ARCHIVES } from '../server/instructions.mjs';
import { chart } from '../shared/rules.js';
import { Deck } from '../audio/playback.js';
import { responseAt, responsePart } from '../web/harmony.js';

test('the marked lead and reply notes wait for the audible answer, including rests', () => {
  const record = { asset: 2, lanes: [1, 3, 0, 2, 1] };
  const notes = [91, 0, 1, 181, 0];
  for (const second of [false, true]) {
    const events = responsePart(record, notes, second);
    assert.equal(responseAt(events, -1, second), -1);
    for (const [index, code] of notes.entries()) {
      const expected = answer(record.asset, index, record.lanes[index], code, second);
      const at = expected?.time ?? index * 500 + (second ? 375 : 250);
      assert.equal(responseAt(events, at - 0.01, second), index - 1);
      assert.equal(responseAt(events, at, second), index);
      assert.equal(events[index]?.midi, expected?.midi);
      if (!code) assert.equal(events[index], null);
    }
    assert.equal(responseAt(events, 32000, second), 4);
  }
});

test('combo cues follow the played bar, respect mute and stay out of the music buffer', () => {
  const prefs = { volume: 80, silent: false };
  const deck = new Deck(prefs);
  deck.context = { currentTime: 4.5 };
  const notes = [];
  deck.cue = (kind, midi, at, level) => notes.push({ kind, midi, at, level });
  for (const asset of [0, 1, 2])
    for (const count of [8, 16, 24, 32]) {
      const index = count - 1;
      notes.length = 0;
      deck.streak({ asset }, index, count);
      assert.equal(notes.length, count >= 24 ? 3 : 2);
      for (const [i, note] of notes.entries()) {
        assert.equal(note.midi, pitch(asset, index, i + 1) + 12);
        assert.ok(note.at >= 4.5 && note.at < 4.75);
        assert.ok(note.level < 0.1);
      }
    }
  prefs.silent = true;
  notes.length = 0;
  deck.streak({ asset: 2 }, 7, 8);
  assert.equal(notes.length, 0);
  assert.equal(deck.cache.pending.size + deck.cache.completed.size, 0);
});

test('every legal offset fits in the gaps of a two-person take', () => {
  for (let lane = 0; lane < 4; lane++)
    for (let code = 1; code <= 181; code++) {
      const a = answer(2, 10, lane, code),
        b = answer(2, 10, lane, code, true);
      assert.ok(a.time >= 5232 && a.time <= 5268);
      assert.ok(b.time >= 5357 && b.time <= 5393);
      assert.ok(b.time - 5268 >= 89);
      assert.ok(a.midi > b.midi);
    }
  assert.equal(answer(2, 10, 3, 0), null);
});

test('Side B keeps the buyer and the first distinct available performer', () => {
  const take = (player) => ({ player, points: 64, notes: Array(32).fill(91) });
  const lead = take('current'),
    backing = take('earlier'),
    helper = take('helper'),
    buyer = take('new');
  const previous = { lead, backing };
  assert.deepEqual(keepCut(previous, null), previous);
  assert.deepEqual(keepCut(previous, buyer, helper), { lead: buyer, backing: helper });
  assert.deepEqual(keepCut(previous, lead, lead), previous);
  assert.deepEqual(keepCut(previous, null, helper), { lead: helper, backing: lead });
  const r = { ...previous, asset: 2, mix: 1, lanes: chart(ARCHIVES[0].prices) };
  assert.equal(performance(soundData(r, 'a')).length, 0);
  assert.equal(performance(soundData(r, 'b')).length, 64);
  assert.notEqual(songKey(soundData(r, 'a')), songKey(soundData(r, 'b')));
  assert.throws(() => validateSong({ ...soundData(r), lanes: [1, 0] }));
});

function audibility(left, right) {
  let max = 0,
    mono = 0,
    difference = 0,
    sum = 0;
  for (let i = 0; i < left.length; i++) {
    const l = left[i],
      r = right[i];
    const value = (l + r) / 2;
    max = Math.max(max, Math.abs(l), Math.abs(r));
    sum += value;
    mono += value * value;
    difference += (l - r) * (l - r) * 0.25;
  }
  const rms = Math.sqrt(mono / left.length);
  assert.ok(max < 0.8913 && max > 0.4, 'headroom for the output');
  assert.ok(rms > 0.1 && rms < 0.25, 'mono playback level');
  assert.ok(Math.abs(sum / left.length) < 0.01, 'small DC offset');
  const ratio = difference / mono;
  assert.ok(ratio > 0.005 && ratio < 0.25, 'audible stereo without mono cancellation');
  for (const track of [left, right]) {
    const seam = Math.abs(track.at(-1) - track[0]);
    assert.ok(seam < 0.06, 'no large step across the loop');
  }
}
test('all three mixes render repeatably with stereo headroom and a 16-second PCM download', () => {
  const rack = new PrintRack();
  for (const mix of [0, 1, 2]) {
    const row = ARCHIVES[mix],
      lanes = chart(row.prices);
    const score = { mix, asset: row.asset, lanes };
    const a = rack.render(score);
    const lead = Array.from({ length: 32 }, (_, i) => (i % 4 === 1 ? 0 : 85));
    const backing = Array.from({ length: 32 }, (_, i) => (i % 3 ? 151 : 91));
    const b = rack.render({ ...score, lead, backing });
    for (const clip of [a, b]) {
      assert.equal(clip.sampleRate, 48000);
      assert.equal(clip.left.length, SAMPLES);
      assert.equal(clip.right.length, SAMPLE_RATE * 16);
      audibility(clip.left, clip.right);
    }
    const data = waveBytes(b);
    const header = Buffer.from(data.buffer, 0, 44);
    assert.equal(data.length, 44 + 16 * 48000 * 4);
    assert.equal(header.subarray(0, 4).toString(), 'RIFF');
    assert.equal(header.subarray(8, 12).toString(), 'WAVE');
    assert.equal(header.readUInt16LE(22), 2);
    assert.equal(header.readUInt32LE(24), 48000);
    assert.equal(header.readUInt16LE(34), 16);
    assert.equal(header.readUInt32LE(40), data.length - 44);
    assert.ok(b.left.some((n, i) => Math.abs(n - a.left[i]) > 0.08));
    assert.deepEqual(waveBytes(rack.render(score)), waveBytes(a));
  }
});

test('soloing each component changes the audio and leaves just that part in the MIDI', () => {
  const rack = new PrintRack();
  const score = {
    asset: 2,
    mix: 0,
    lanes: chart(ARCHIVES[0].prices),
    lead: Array(32).fill(83),
    backing: Array(32).fill(113),
  };
  const full = waveBytes(rack.render(score));
  const all = ['Side A - Market', 'Side B - Lead', 'Side B - Reply', 'Bass', 'Pad', 'Keys', 'Drums'];
  const expected = { rhythm: all.slice(3), market: [all[0]], lead: [all[1]], reply: [all[2]] };
  const keys = new Set();
  const solo = [];
  for (const [name, parts] of Object.entries(expected)) {
    const chosen = soloPart(score, name);
    keys.add(songKey(chosen));
    const file = Buffer.from(midiBytes(chosen));
    assert.equal(file.readUInt16BE(10), parts.length + 1);
    for (const part of all) assert.equal(file.includes(part), parts.includes(part));
    const pcm = rack.render(chosen);
    assert.ok(pcm.left.some((n) => Math.abs(n) > 0.05));
    assert.ok(pcm.right.some((n) => Math.abs(n) > 0.05));
    const wave = waveBytes(pcm);
    for (const prev of [...solo, full]) assert.notEqual(Buffer.compare(prev, wave), 0);
    solo.push(wave);
  }
  assert.equal(keys.size, 4);
  assert.ok(!keys.has(songKey(score)));
  assert.deepEqual(waveBytes(rack.render(score)), full);
  assert.throws(() => soloPart({ ...score, backing: null }, 'reply'), /Choose a part/);
  assert.throws(() => soloPart(score, 'xyz'));
  assert.equal(soloPart(score, ''), score);
});
