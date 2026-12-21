// Standard MIDI File type 1. Five ticks per millisecond keeps the 0.2 ms
// resolution of the arranged answer notes. The backing is a playable
// arrangement guide. Recorded performances and production stay in the WAV.
import { BEAT } from '../shared/rules.js';
import { arrangement, INSTRUMENTS } from './catalog.js';
import { marketNotes, playedNote } from './touch.js';
import { pitch, performance, soloPart } from './score.js';
import { backingTrack } from './arrange.js';
import { pressBand } from './press-band.js';

const ppq = 2500,
  end = ppq * 32;
const tick = (ms) => Math.round((ms * ppq) / BEAT);
const text = (s) => Array.from(new TextEncoder().encode(s));
const word = (n) => [(n >>> 8) & 255, n & 255];
const long = (n) => [...word(n >>> 16), ...word(n)];
function variable(n) {
  const bytes = [n & 127];
  while ((n = n >>> 7)) bytes.unshift((n & 127) | 128);
  return bytes;
}
function meta(type, s) {
  const bytes = text(s);
  return [255, type, ...variable(bytes.length), ...bytes];
}
function track(name, messages) {
  let previous = 0;
  const bytes = [0, ...meta(3, name)];
  messages.sort((a, b) => a.time - b.time || a.order - b.order);
  for (const { time, data } of messages) {
    bytes.push(...variable(time - previous), ...data);
    previous = time;
  }
  bytes.push(...variable(end - previous), 255, 47, 0);
  return [...text('MTrk'), ...long(bytes.length), ...bytes];
}
function description(title, mint) {
  return track(title, [
    { time: 0, order: 0, data: [255, 81, 3, 7, 161, 32] }, // 500000 microseconds per quarter
    { time: 0, order: 1, data: [255, 88, 4, 4, 2, 24, 8] },
    { time: 0, order: 2, data: meta(1, 'Beat the Ask / ' + (mint || 'personal copy')) },
  ]);
}
const programs = { piano: 0, felt: 0, rhodes: 4, guitar: 27, pluck: 28 };
function lane(name, channel, preset, pan = 64, instrument = null) {
  const notes = [];
  function note(ms, pitch, vel, length) {
    const at = Math.max(0, tick(ms));
    if (at >= end) return;
    notes.push({
      at,
      pitch,
      velocity: Math.min(127, Math.max(1, Math.round(vel))),
      off: Math.min(end, at + Math.max(1, tick(length))),
    });
  }
  function render() {
    if (!notes.length) return null;
    const events = [{ time: 0, order: -3, data: [176 + channel, 10, pan] }];
    if (instrument) events.push({ time: 0, order: -4, data: meta(4, INSTRUMENTS[instrument]) });
    if (preset !== null)
      events.push({ time: 0, order: -2, data: [192 + channel, programs[instrument] ?? preset] });
    const active = new Map();
    for (const n of notes.sort((a, b) => a.at - b.at)) {
      const previous = active.get(n.pitch);
      if (previous && previous.off > n.at) previous.off = n.at;
      active.set(n.pitch, n);
    }
    for (const n of notes) {
      if (n.off <= n.at) continue;
      events.push(
        { time: n.at, order: 1, data: [144 + channel, n.pitch, n.velocity] },
        { time: n.off, order: 0, data: [128 + channel, n.pitch, 0] },
      );
    }
    return track(name, events);
  }
  return { note, render };
}

export function midiBytes(selected, { title = 'Beat the Ask', mint = '' } = {}) {
  const data = soloPart(selected, selected.stem);
  const { asset, mix, lanes } = data;
  const studio = arrangement(data);
  const a = lane('Side A - Market', 0, [81, 11, 10][mix], 64, studio?.parts[0]);
  const b = lane('Side B - Lead', 1, [10, 4, 89][mix], studio ? 38 : 83, studio?.parts[1]);
  const partner = lane('Side B - Reply', 2, [12, 13, 98][mix], studio ? 92 : 37, studio?.parts[2]);
  const bass = lane('Bass', 3, studio?.generated ? 33 : [38, 33, 39][mix]);
  const pad = lane('Pad', 4, studio?.generated ? 48 : [89, 48, 88][mix], 56);
  const chords = lane('Keys', 5, [4, 7, 11][mix], 72);
  const drums = lane('Drums', 9, null);
  if (!data.stem || data.stem === 'market')
    lanes.forEach((key, i) => {
      const midi = pitch(asset, i, key);
      if (!studio) return a.note(i * BEAT, midi, i % 4 === 0 ? 104 : 91, 290);
      const [, , , level, , , duration] = marketNotes(studio, i, midi, key)[0];
      a.note(i * BEAT, midi, 29 + 675 * level, duration * 1000);
    });
  for (const n of performance(data)) {
    const voice = n.second ? partner : b;
    if (studio) {
      const note = playedNote(studio, n);
      voice.note(n.time, n.midi, note.gain * 834, note.length * 1000);
      continue;
    }
    voice.note(
      n.time,
      n.midi,
      (n.grade === 2 ? 103 : 77) * (1 - Math.abs(n.shift) * 0.00069),
      n.second ? 103 : 147,
    );
  }
  const kit = {
    kick: 36,
    snare: 38,
    ghost: 38,
    clap: 39,
    open: 46,
    hat: 42,
    hatLift: 46,
    hatSoft: 42,
    rim: 37,
    shake: 82,
    bongo: 60,
    tom: 45,
    mute: 37,
    crash: 49,
  };
  const sax = lane('Alto sax', 6, 65, 73);
  const rhythmGuitar = lane('Guitar', 7, 27, 47);
  const piano = lane('Piano', 8, 0, 62);
  const includeBand = !data.stem || data.stem === 'rhythm';
  if (includeBand && studio?.generated) {
    const voices = {
      bass,
      strings: pad,
      rhodes: chords,
      guitar: rhythmGuitar,
      piano,
      felt: piano,
      sax,
    };
    pressBand(data, 2, (kind, n, time, gain, _pan, _room, gate) => {
      if (kind === 'market') return;
      const voice = voices[kind];
      if (voice) voice.note(time * 1000, n, 34 + gain * 615, gate * 1000);
      else if (kit[kind])
        drums.note(time * 1000, kit[kind], gain ** 0.56 * 222, kind === 'open' ? 120 : 57);
    });
  } else if (includeBand)
    backingTrack(
      {
        mix,
        put(kind, pitch, seconds, gain, _pan, _send, hold) {
          const ms = seconds * 1000;
          if (kind === 'bass') bass.note(ms, pitch, gain * 399, hold * 1000);
          else if (kind === 'pad') pad.note(ms, pitch, gain * 807, 1880);
          else if (kind === 'chord') chords.note(ms, pitch, gain * 1092, (hold ?? 0.194) * 1000);
          else if (kit[kind])
            drums.note(ms, kit[kind], gain ** 0.54 * 154, kind === 'open' ? 120 : 57);
        },
      },
      asset,
    );
  const tracks = [
    description(title, mint),
    ...[a, b, partner, bass, pad, chords, drums, sax, rhythmGuitar, piano]
      .map((t) => t.render())
      .filter(Boolean),
  ];
  return Uint8Array.from([
    ...text('MThd'),
    ...long(6),
    ...word(1),
    ...word(tracks.length),
    ...word(ppq),
    ...tracks.flat(),
  ]);
}
