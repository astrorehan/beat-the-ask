import { Bank } from './voices.js';
import { SAMPLES, SAMPLE_RATE as SR, soloPart } from './score.js';
import { backingTrack, sideA, sideB } from './arrange.js';

const zero = () => new Float32Array(SAMPLES);
let empty;
function quiet() {
  if (!empty) {
    const silence = zero();
    empty = { left: silence, right: silence };
  }
  return empty;
}

// The dry and room sends are circular, including the tiny tails of the last
// beat. A gate tapers a voice before the end of a short bass or chord hit.
export class Session {
  constructor(bank) {
    this.bank = bank;
    this.mix = bank.mix;
    this.left = zero();
    this.right = zero();
    this.send = zero();
    this.events = 0;
  }
  put(name, midi, seconds, gain, pan, send, gate) {
    this.play(this.bank.get(name, midi), seconds, gain, pan, send, gate);
  }
  play(wave, seconds, gain, pan, send, gate) {
    const start = Math.round(seconds * SR);
    const n = gate ? Math.min(wave.length, Math.round(gate * SR)) : wave.length;
    const cutoff = n < wave.length ? n - Math.min(Math.round(0.032 * SR), Math.floor(n * 0.23)) : n;
    const norm = n > cutoff ? 1 / (n - cutoff) : 0;
    const l = gain * Math.sqrt(1 - pan),
      r = gain * Math.sqrt(1 + pan),
      v = gain * send;
    const left = this.left,
      right = this.right,
      wet = this.send;
    let pos = (start + SAMPLES) % SAMPLES;
    for (let i = 0; i < n; i++) {
      const value = i < cutoff ? wave[i] : wave[i] * (n - i) * norm;
      left[pos] += l * value;
      right[pos] += r * value;
      wet[pos] += value * v;
      if (++pos === SAMPLES) pos = 0;
    }
    this.events++;
  }
  // A set of short early reflections plus a damped delay network. Start
  // a second and a half before zero to prime it with the end of the song.
  ambience() {
    const { left, right, send, mix } = this;
    const trim = [0.176, 0.148, 0.187][mix];
    const damp = [0.45, 0.41, 0.35][mix];
    const feedback = [0.69, 0.64, 0.73][mix];
    const a = new Float32Array(1499),
      b = new Float32Array(1823);
    const c = new Float32Array(2269),
      d = new Float32Array(2741);
    let ia = 0,
      ib = 0,
      ic = 0,
      id = 0,
      va = 0,
      vb = 0,
      vc = 0,
      vd = 0;
    for (let i = -SR * 1.5; i < SAMPLES; i++) {
      const v = send[i < 0 ? i + SAMPLES : i];
      const earlyLeft =
        send[(i - 769 + SAMPLES) % SAMPLES] * 0.43 - send[(i - 1681 + SAMPLES) % SAMPLES] * 0.19;
      const earlyRight =
        send[(i - 958 + SAMPLES) % SAMPLES] * 0.4 + send[(i - 1908 + SAMPLES) % SAMPLES] * 0.21;
      va += damp * (a[ia] - va);
      vb += damp * (b[ib] - vb);
      vc += damp * (c[ic] - vc);
      vd += damp * (d[id] - vd);
      // A normalized Hadamard feedback matrix keeps decays bounded.
      a[ia] = v + (va + vb + vc + vd) * (0.5 * feedback);
      b[ib] = v + (va - vb + vc - vd) * (0.5 * feedback);
      c[ic] = v + (va + vb - vc - vd) * (0.5 * feedback);
      d[id] = v + (va - vb - vc + vd) * (0.5 * feedback);
      if (++ia === a.length) ia = 0;
      if (++ib === b.length) ib = 0;
      if (++ic === c.length) ic = 0;
      if (++id === d.length) id = 0;
      if (i >= 0) {
        // Opposite polarity only on the early stereo difference. Folding
        // down to a single speaker keeps the original instrument intact.
        const wide = (earlyLeft - earlyRight) * 0.49;
        left[i] += (0.7 * va + 0.59 * vc - 0.23 * vb + earlyLeft) * trim + wide;
        right[i] += (0.69 * vb + 0.56 * vd - 0.21 * vc + earlyRight) * trim - wide;
      }
    }
    this.send = null;
    return this;
  }
  finish() {
    this.ambience();
    return { left: this.left, right: this.right };
  }
}

function masterChannel(a, b, c, gain) {
  const output = new Float32Array(SAMPLES);
  let dc = 0;
  // Warm the DC blocker with the preceding tail. No look-ahead compressor
  // or platform audio effects change the timing of the first kick.
  const pole = 1 - Math.exp((-2 * Math.PI * 18) / SR);
  for (let i = -4800; i < SAMPLES; i++) {
    const j = i < 0 ? i + SAMPLES : i;
    const dry = a[j] + b[j] + (c ? c[j] : 0);
    dc += pole * (dry - dc);
    const value = (dry - dc) * gain;
    if (i >= 0) output[i] = 0.88 * Math.tanh(value);
  }
  return output;
}

export function master(mix, bed, lead, answer) {
  const volume = [1.345, 1.54, 1.39][mix];
  return {
    left: masterChannel(bed.left, lead.left, answer?.left, volume),
    right: masterChannel(bed.right, lead.right, answer?.right, volume),
    sampleRate: SR,
  };
}

export function validateSong(data) {
  const valid = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  const list = (a, n) => Array.isArray(a) && a.length === 32 && a.every((v) => valid(v, n));
  if (
    !valid(data.asset, 2) ||
    !valid(data.mix, 2) ||
    !list(data.lanes, 3) ||
    (data.lead && !list(data.lead, 181)) ||
    (data.backing && !list(data.backing, 181))
  )
    throw Error('Invalid score.');
}

export class PrintRack {
  constructor() {
    this.reset();
  }
  reset() {
    this.bank = null;
    this.rhythm = null;
    this.melody = null;
  }
  stems(data) {
    validateSong(data);
    const { asset, mix, lanes } = data;
    if (this.bank?.mix !== mix || this.asset !== asset) {
      this.reset();
      this.asset = asset;
      this.bank = new Bank(mix);
      const session = new Session(this.bank);
      backingTrack(session, asset);
      this.rhythm = session.finish();
    }
    const tune = lanes.join('');
    if (!this.melody || this.tune !== tune) {
      const session = new Session(this.bank);
      sideA(session, data);
      this.melody = session.finish();
      this.tune = tune;
    }
    let answers;
    if (data.lead || data.backing) {
      const session = new Session(this.bank);
      sideB(session, data);
      answers = session.finish();
    }
    return { bed: this.rhythm, lead: this.melody, answer: answers };
  }
  render(data) {
    const { stem } = data;
    const { bed, lead, answer } = this.stems(soloPart(data, stem));
    // Use the same synth, position, reverb and master as the original.
    // The non-linear master operates on each solo separately.
    return master(
      data.mix,
      !stem || stem === 'rhythm' ? bed : quiet(),
      !stem || stem === 'market' ? lead : quiet(),
      answer,
    );
  }
}
