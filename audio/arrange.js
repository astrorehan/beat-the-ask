import { BASS, HARMONY, TRANSPOSE, pitch, performance } from './score.js';

// Patterns are in sixteenths inside each two-second bar. An off-grid
// percussion part is allowed to swing. All 32 market notes stay on the grid.
const beats = [
  {
    kicks: [
      [0, 4, 8, 12],
      [0, 4, 8, 12],
      [0, 4, 8, 12],
      [0, 4, 8, 12, 15],
    ],
    snares: [4, 12],
    bass: [
      [0, 0, 3.35, 1],
      [6, 0, 2, 0.82],
      [10, 12, 1.73, 0.78],
      [14, 0, 1.8, 0.82],
    ],
    chords: [2, 6, 10, 14],
    swing: 0.004,
  },
  {
    kicks: [
      [0, 6, 8, 14],
      [0, 3, 7, 10, 14],
      [0, 6, 8, 11, 14],
      [0, 3, 8, 10, 13],
    ],
    snares: [4, 12],
    bass: [
      [0, 0, 2.9, 1],
      [3, 12, 1, 0.57],
      [6, 0, 1.4, 0.85],
      [8, 0, 2.3, 0.9],
      [11, 7, 1, 0.64],
      [14, 12, 1.3, 0.71],
    ],
    chords: [2, 5, 7, 10, 13, 15],
    swing: 0.017,
  },
  {
    kicks: [
      [0, 6, 12],
      [0, 5, 12, 14],
      [0, 6, 12],
      [0, 5, 10, 14],
    ],
    snares: [8],
    bass: [
      [0, 0, 4.8, 1],
      [6, 0, 1.8, 0.82],
      [8, 12, 3, 0.67],
      [12, 0, 3.5, 0.92],
    ],
    chords: [2, 6, 10, 14],
    swing: 0.008,
  },
];

function drums(out, bar, style) {
  const mix = out.mix,
    p = bar % 4;
  const at = (unit, shift = 0) => 2 * bar + unit * 0.125 + shift;
  for (const unit of style.kicks[p]) {
    if (bar === 3 && unit >= 12) continue;
    const light = unit % 4 !== 0;
    out.put('kick', 0, at(unit), [0.536, 0.51, 0.5][mix] * (light ? 0.78 : 1), 0, 0);
  }
  for (const unit of style.snares) {
    if (bar === 3 && unit === 12) continue;
    const t = at(unit, mix === 1 ? 0.013 : 0.007);
    out.put('snare', 0, t, [0.211, 0.272, 0.312][mix], 0.02, [0.24, 0.24, 0.58][mix]);
    if (mix !== 1 || unit === 12) {
      out.put('clap', 0, t + 0.002, 0.199, -0.55, 0.42);
      out.put('clap', 0, t + 0.013, 0.166, 0.77, 0.32);
    }
  }
  if (mix === 0 || mix === 2) {
    for (let unit = 0; unit < 16; unit += 2) {
      const up = unit % 4 === 2;
      if (mix === 2 && !up && bar % 2 === 0) continue;
      const open = up && mix === 0 && !(p === 3 && unit === 14);
      out.put(
        open ? 'open' : 'hat',
        0,
        at(unit, 0.003),
        up ? (mix === 0 ? 0.11 : 0.102) : 0.058,
        up ? 0.48 : -0.35,
        0.19,
      );
    }
  } else {
    for (let unit = 0; unit < 16; unit += 1) {
      const off = unit % 2 === 1;
      if (off && (unit + bar) % 5 === 0) continue;
      const open = (bar + 2) % 4 === 0 && unit === 14;
      const weight = off ? 0.042 : unit % 4 ? 0.1 : 0.072;
      out.put(open ? 'open' : 'hat', 0, at(unit, off ? style.swing : 0.003), weight, 0.5, 0.15);
    }
    out.put('snare', 0, at(10, 0.009), 0.081, -0.08, 0.18, 0.115);
    if (p === 3) out.put('snare', 0, at(15, style.swing), 0.13, -0.18, 0.25);
  }
  if (bar > 0 && mix !== 2) {
    for (const step of mix === 1 ? [1, 7, 9, 15] : [3, 7, 11, 15]) {
      out.put('shake', 0, at(step, style.swing - 0.006), step === 7 ? 0.133 : 0.094, -0.75, 0.12);
    }
  }
  if (mix === 2 && bar % 2)
    for (const step of [3, 5, 13, 15]) {
      out.put('hat', 0, at(step, style.swing), 0.061, -0.42, 0.37);
    }
  if (mix === 1 || bar >= 3) {
    const steps = mix === 1 ? [3, 10, 14] : mix === 0 ? [3, 10] : [6, 14];
    for (const step of steps) {
      out.put(
        'rim',
        0,
        at(step, step % 2 ? style.swing : 0.004),
        mix === 1 ? 0.102 : 0.066,
        -0.38,
        0.35,
      );
    }
  }
  // A small lift every four bars and a pickup before the loop returns.
  if (p === 3) {
    if (mix !== 1) out.put('sweep', 0, at(4), mix === 0 ? 0.076 : 0.071, 0.08, 0.26);
    if (bar === 7) {
      for (const step of mix === 1 ? [7, 9] : mix === 0 ? [12, 14, 15] : [12, 14]) {
        out.put('snare', 0, at(step, 0.014), 0.089, -0.2, 0.32, 0.11);
      }
    }
  }
}

function section(out, bar, style, shift) {
  const mix = out.mix,
    p = bar % 4;
  const at = (unit) => 2 * bar + unit * 0.125;
  const root = BASS[p] + shift;
  const chord = HARMONY[p].map((value) => value + shift);
  for (const [step, interval, length, volume] of style.bass) {
    const wait = step % 2 ? style.swing : 0;
    const down = step === 0 && mix !== 1;
    if (p === 3 && bar < 4 && step >= 12) continue;
    const time = at(step) + wait + (down ? 0.019 : 0.007);
    const note = p === 3 && step === 14 && interval === 12 ? root + 14 : root + interval;
    const gain = [0.218, 0.232, 0.18][mix] * volume;
    out.put('bass', note, time, gain, 0, 0.017, length * 0.125);
  }
  for (let j = 0; j < 4; j++) {
    const a = [-0.81, 0.78, -0.54, 0.47][j] * (bar % 2 === 1 ? -0.96 : 1);
    const gain = [0.06, 0.045, 0.074][mix] * (j === 3 ? 0.82 : 1);
    out.put('pad', chord[j], at(0) + j * 0.004, gain, a, 0.61);
  }
  if (mix === 2) {
    const colors = bar < 4 ? [2, 3, 0, 1] : [3, 1, 2, 1];
    style.chords.forEach((step, j) => {
      const note = chord[colors[j]] + (j > 1 ? 12 : 0);
      const pan = [-0.51, 0.43, 0.62, -0.54][j];
      out.put('chord', note, at(step), 0.076, pan, 0.51);
      out.put('chord', note, at(step) + 0.375, 0.028, -pan, 0.5);
    });
  } else {
    const strum = mix === 1 ? 0.0048 : 0.0031;
    const placements = mix === 0 && bar % 4 === 0 ? [2, 10] : style.chords;
    placements.forEach((step, i) => {
      const soft = mix === 1 && step % 2 === 1;
      const hit = at(step) + (soft ? style.swing : 0.004);
      const level = (mix === 1 ? 0.069 : 0.052) * (soft ? 0.74 : 1);
      if (p === 3 && i === placements.length - 1) return;
      for (let j = 0; j < chord.length; j++) {
        const midi = chord[j] + (mix === 1 && j === 0 ? 12 : 0);
        const pan = [-0.71, 0.78, -0.5, 0.73][j];
        out.put('chord', midi, hit + strum * j, level, pan, 0.35, soft ? 0.106 : 0.22);
      }
    });
  }
}

export function backingTrack(out, asset) {
  const style = beats[out.mix];
  for (let bar = 0; bar < 8; bar++) {
    drums(out, bar, style);
    section(out, bar, style, TRANSPOSE[asset]);
  }
}
export function sideA(out, data) {
  const { asset, mix, lanes } = data;
  for (let index = 0; index < lanes.length; index++) {
    const lane = lanes[index];
    const midi = pitch(asset, index, lane);
    const amp =
      [0.239, 0.245, 0.213][mix] * [1.037, 1, 0.97, 0.91][lane] * [1, 0.91, 0.99, 0.93][index % 4];
    const pan = (lane - 1.5) * 0.16,
      at = 0.5 * index;
    out.put('lead', midi, at, amp, pan, 0.49);
    // The second half opens the voicing without adding an extra onset.
    if (index >= 16) {
      const upper = amp * [0.19, 0.16, 0.23][mix];
      out.put('lead', midi + 12, at + 0.015, upper, -0.46 + pan, 0.56, 0.33);
    }
    if (mix === 0 && index % 4 === 0)
      out.put('chord', midi - 12, at + 0.013, 0.039, 0.45, 0.35, 0.215);
    const width = index % 2 ? -0.78 : 0.78;
    out.put('lead', midi, at + 0.375, amp * [0.215, 0.146, 0.235][mix], width, 0.45, 0.375);
    out.put('lead', midi, at + 0.75, amp * [0.075, 0.038, 0.094][mix], -width, 0.51, 0.325);
  }
}
export function sideB(out, data) {
  for (const event of performance(data)) {
    const { time, second, lane, midi, grade, shift } = event;
    const instrument = second ? 'partner' : 'answer';
    const t = time / 1000;
    const amp = (second ? 0.206 : 0.204) * (grade === 2 ? 1 : 0.75) * (1 - Math.abs(shift) * 0.00069);
    const pan = (second ? -0.59 : 0.49) + 0.071 * (lane - 1.5) + shift * 0.00055;
    out.put(instrument, midi, t, amp, pan, 0.41);
    if (!second && grade === 2) {
      out.put('answer', midi - 12, t + 0.009, amp * 0.26, -0.58, 0.44, 0.14);
    }
  }
}
