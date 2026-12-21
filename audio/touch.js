import { SAMPLE_RATE } from './score.js';
import bank from './instruments.json' with { type: 'json' };

// The kit contains short, tuned instrument attacks. A signed take carries
// only note choices and timing. No file can supply code or change the kit.
export function unpackKit(bytes) {
  if (bytes?.length !== bank.length) throw Error('The instrument bank is incomplete.');
  const table = Float32Array.from({ length: 256 }, (_, i) => {
    const value = (i - 128) / 127;
    return (Math.sign(value) * 6 * (128 ** Math.abs(value) - 1)) / 127;
  });
  return Float32Array.from(bytes, (x) => table[x]);
}

// Start on the breath or the bow. Pressure and vibrato grow within the
// note. The short horn pickups need a faster release than the string bed.
function sustained(x, hold, index, horn) {
  const tail = horn ? (hold < 0.2 ? 0.039 : 0.108) : 0.24;
  const count = Math.min(x.length - 2, Math.round((hold + tail) * SAMPLE_RATE));
  const wave = new Float32Array(count);
  const phase = (2 * Math.PI * (horn ? 5.2 : 4.3)) / SAMPLE_RATE;
  const curl = horn ? [0.074, 0.013, 0.03, 0.018, 0.041, 0.008, 0.011, 0.052][index % 8] : 0.0008;
  const attack = horn ? 0.009 : 0.123;
  const until = Math.max(0.004, count / SAMPLE_RATE - tail);
  let pos = 0;
  for (let i = 0; i < count; i++) {
    const t = i / SAMPLE_RATE;
    const env = Math.min(1, t / attack) * Math.min(1, (count - i - 1) / (tail * SAMPLE_RATE));
    const vib = Math.sin(i * phase + index * 2.1) * Math.min(1, Math.max(0, t - 0.12) * 6);
    const bend = Math.max(0, 1 - t / 0.08);
    const decay = Math.max(0, t - until) / tail;
    const k = Math.floor(pos);
    if (k >= x.length - 1) break;
    wave[i] = (x[k] + (pos - k) * (x[k + 1] - x[k])) * env * (1 + 0.056 * vib);
    pos += 1 - curl * bend * bend + vib * (horn ? 0.012 : 0.001) - (horn ? 0.063 : 0) * decay * decay;
  }
  return wave;
}

export class InstrumentBank {
  constructor(bytes) {
    this.wave = unpackKit(bytes);
    this.voices = new Map();
  }
  strike(name, note, hold, index = 0) {
    const x = this.get(name, note);
    if (name === 'sax' || name === 'strings') return sustained(x, hold, index, name === 'sax');
    const guitar = name === 'pluck' || name === 'guitar';
    const piano = name === 'piano' || name === 'felt';
    const release = guitar ? 0.112 : piano ? 0.242 : 0.186;
    const gate = Math.round(SAMPLE_RATE * hold);
    const length = Math.min(x.length - 1, gate + Math.round(release * SAMPLE_RATE));
    const wave = new Float32Array(length);
    // The string settles onto the note. Velocity affects the pickup and
    // the hammer, not the quantized onset or the pitch the chart names.
    const bend = guitar ? [0.0154, 0.0031, 0.0063, 0.0021, 0.0108][index % 5] : 0;
    const lower = piano && note > 68 ? this.get(name, note - 12) : null;
    let offset = 0;
    const ring = guitar ? 0.417 : piano ? 0.96 : 1.06;
    const sustain = Math.exp(-1 / (SAMPLE_RATE * ring));
    let env = 1;
    for (let i = 0; i < length; i++) {
      const pos = bend ? i - bend * offset : i;
      const k = Math.floor(pos);
      const amp = x[k] + (pos - k) * (x[k + 1] - x[k]);
      const tail = i < gate ? 0 : (i - gate) / Math.max(1, length - gate);
      const under = lower && i >= 197 ? (lower[i - 197] ?? 0) * 0.197 : 0;
      wave[i] = (amp + under) * env * (1 - tail) * (1 - tail);
      env *= sustain;
      offset += 1 - offset / 1470;
    }
    return wave;
  }
  get(name, note) {
    const key = name + '/' + note;
    if (this.voices.has(key)) return this.voices.get(key);
    const samples = bank.anchors[name];
    const [root, first, length, rate = bank.sampleRate] = samples.reduce((a, b) =>
      Math.abs(b[0] - note) < Math.abs(a[0] - note) ? b : a,
    );
    const x = this.wave.subarray(first, first + length);
    const advance = (rate / SAMPLE_RATE) * 2 ** ((note - root) / 12);
    const y = new Float32Array(Math.ceil((x.length - 2) / advance));
    // Cubic interpolation preserves the pick or hammer attack on pitches
    // between anchors. No time-stretching of the played rhythm is needed.
    for (let i = 0; i < y.length; i++) {
      const pos = i * advance;
      const n = Math.floor(pos),
        f = pos - n;
      const a = x[n - 1] ?? 0,
        b = x[n],
        c = x[n + 1],
        d = x[n + 2];
      y[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    }
    this.voices.set(key, y);
    return y;
  }
}

const accent = [1, 0.83, 0.91, 0.8, 0.88, 0.98, 0.86, 0.74];
const long = [
  0.324, 0.184, 0.227, 0.143, 0.223, 0.34, 0.237, 0.167, 0.298, 0.143, 0.24, 0.23, 0.138, 0.296,
  0.177, 0.364,
];
// The singer and saxophonist leave different windows for price notes.
// All 32 pitches sound on the grid, including the softer notes under a lyric.
const accents = {
  afterglow: [
    1, 0.45, 0.4, 0.94, 0.58, 0.51, 1, 0.99, 0.64, 0.43, 0.37, 0.67, 1, 0.92, 0.4, 0.79, 1, 0.42, 0.6,
    0.95, 0.84, 0.49, 0.92, 0.89, 1, 0.48, 0.47, 0.99, 0.93, 0.45, 0.76, 0.87,
  ],
  velour: [
    0.976, 0.769, 0.749, 1.104, 0.763, 0.981, 0.928, 0.753, 0.931, 0.846, 0.992, 0.852, 0.831, 0.937,
    1.13, 0.767, 0.94, 0.754, 1.017, 0.893, 0.886, 1.08, 0.73, 0.818, 0.938, 0.857, 0.913, 0.981,
    0.912, 0.893, 0.957, 0.797,
  ],
  tide: [
    0.66, 0.46, 0.4, 0.48, 0.87, 0.46, 0.41, 0.64, 0.58, 0.46, 0.78, 0.89, 0.62, 0.56, 0.43, 0.78,
    0.68, 0.51, 0.49, 0.76, 0.82, 0.52, 0.84, 0.81, 0.64, 0.51, 0.55, 0.68, 0.56, 0.44, 0.52, 0.85,
  ],
};
const gain = {
  neon: 0.102,
  velvet: 0.114,
  night: 0.132,
  afterglow: 0.114,
  orbit: 0.09,
  tide: 0.107,
  bloom: 0.102,
  lap: 0.111,
  velour: 0.157,
  signal: 0.109,
  shift: 0.119,
};

export function marketNotes(track, index, note, lane) {
  const level = gain[track.id] * accent[index % 8] * (accents[track.id]?.[index] ?? 1);
  const voice = track.parts[0];
  const pan = (lane - 1.5) * 0.089 + (track.id === 'tide' ? -0.195 : 0);
  const duration = long[index % 16] * (voice === 'felt' ? 2.37 : voice === 'rhodes' ? 1.41 : 1);
  const tones = [[voice, note, 0, level, pan, 0.49, duration]];
  if (voice === 'pluck') {
    tones.push(['guitar', note - 12, 0.008, level * 0.497, -0.145, 0.26, duration * 0.884]);
  }
  if (voice === 'felt') {
    // At a strong beat the softer string is joined by a brighter hammer
    // layer. Avoid striking the very same sample on consecutive prices.
    const intimate = track.id === 'velour' || track.id === 'night';
    const attack = intimate
      ? [
          0.69, 0.38, 0.45, 0.75, 0.34, 0.66, 0.58, 0.39, 0.62, 0.33, 0.65, 0.4, 0.57, 0.55, 0.738,
          0.39,
        ][index % 16]
      : [0.52, 0.18, 0.29, 0.44, 0.17, 0.49, 0.33, 0.21][index % 8];
    if (intimate) tones[0][4] -= 0.39;
    tones[0][3] *= 1 - attack * 0.65;
    tones.push([
      'piano',
      note,
      intimate ? 0.0028 : 0.0008,
      level * attack,
      pan + (intimate ? 0.41 : 0.09),
      intimate ? 0.78 : 0.51,
      duration * 0.92,
    ]);
    if (index % 4 === 0)
      tones.push(['felt', note - 12, 0.011, level * 0.225, -0.28, 0.48, duration * 0.86]);
  }
  const repeat = voice === 'felt' ? 0.099 : voice === 'rhodes' ? 0.134 : 0.179;
  tones.push([
    voice,
    note,
    0.375,
    level * repeat,
    index % 2 ? -0.73 : 0.73,
    0.53,
    Math.min(0.17, duration),
  ]);
  return tones;
}

export function playedNote(track, event) {
  const { midi, second, lane, shift, grade, index } = event;
  const instrument = track.parts[second ? 2 : 1];
  const amp = (grade === 2 ? 1 : 0.779) * (1 - Math.abs(shift) * 0.00069);
  const touch = [1.03, 0.878, 0.976, 0.922, 1, 0.866, 0.957, 0.917][index % 8];
  const gain = { piano: 0.117, guitar: 0.119, rhodes: 0.111, felt: 0.112 }[instrument] * amp * touch;
  const pan = (second ? 0.441 : -0.404) + 0.065 * (lane - 1.5) + shift * 0.00046;
  // The pianist lifts between phrases. The pick stays shorter and
  // makes room for the next downbeat, even in a fast duet.
  const length = (
    instrument === 'piano' || instrument === 'felt'
      ? [0.288, 0.407, 0.227, 0.338, 0.19, 0.286, 0.35, 0.243]
      : instrument === 'rhodes'
        ? [0.243, 0.186, 0.216, 0.311, 0.197, 0.283, 0.188, 0.288]
        : [0.115, 0.142, 0.086, 0.18, 0.127, 0.084, 0.149, 0.193]
  )[index % 8];
  return { instrument, midi, gain, pan, length };
}
