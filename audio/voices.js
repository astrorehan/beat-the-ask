// All sounds are synthesized locally from a few small, reproducible
// instruments. Voices are shared between Web Audio, WAV and the portable cut.
import { hz, SAMPLE_RATE as SR } from './score.js';
const TAU = Math.PI * 2;
const { cos, exp, min, max, tanh } = Math;
const cycle = Float32Array.from({ length: 4097 }, (_, i) => Math.sin((i * TAU) / 4096));
function sin(angle) {
  const value = angle * (4096 / TAU),
    step = Math.floor(value),
    i = step & 4095;
  return cycle[i] + (cycle[i + 1] - cycle[i]) * (value - step);
}
const wave = (seconds) => new Float32Array(Math.round(SR * seconds));
const phase = (midi) => (TAU * hz(midi)) / SR;
const release = (t, length, fade) => min(1, (length - t) / fade);
function noise(seed = 1) {
  let s = seed;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return s / 2147483648;
  };
}
function filtered(seed, lo, hi) {
  const next = noise(seed);
  const high = 1 - exp((-TAU * hi) / SR),
    low = 1 - exp((-TAU * lo) / SR);
  let top = 0,
    bottom = 0;
  return () => {
    const white = next();
    top += high * (white - top);
    bottom += low * (top - bottom);
    return top - bottom;
  };
}

function kick(mix) {
  const out = wave(0.52);
  const air = filtered(371, 1600, 9300);
  const root = [51, 64, 49][mix],
    drive = [1.38, 1.25, 1.58][mix];
  const damp = [10.2, 15.8, 8.6][mix];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    // The phase integral gives a short high transient, a slower pitch dive,
    // then a stable fundamental. A second harmonic survives phone speakers.
    const arc = TAU * (t * root + 2.4 * (1 - exp(-39 * t)) + 0.53 * (1 - exp(-218 * t)));
    const head =
      sin(arc) + 0.24 * sin(2 * arc + 0.35) * exp(-15 * t) + 0.105 * sin(3 * arc) * exp(-25 * t);
    const dust = 0.245 * air() * exp(-195 * t);
    out[i] = tanh(drive * head + dust) * exp(-damp * t) * min(1, t * 2600) * release(t, 0.52, 0.064);
  }
  return out;
}
function snare(mix) {
  const out = wave(0.36);
  const air = filtered(235 + mix, 825, 9700);
  const edge = filtered(515, 3400, 14500);
  const low = [185, 204, 171][mix];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const w = TAU * (low * t + 0.42 * (1 - exp(-115 * t)));
    const body = (sin(w) + 0.4 * sin(w * 1.62)) * exp(-[31, 27, 24][mix] * t);
    const attack = min(1, t * 1700);
    const burst = max(0, 1 - t / 0.006);
    const airTail = exp(-[21, 29, 14][mix] * t);
    const metal = edge() * exp(-68 * t);
    const tone = body * [0.35, 0.59, 0.48][mix];
    out[i] =
      (0.9 * tone + air() * (0.3 * burst + 1.05 * airTail) + 0.52 * metal) *
      attack *
      release(t, 0.36, mix === 2 ? 0.14 : 0.05);
  }
  return out;
}
function clap() {
  const out = wave(0.33),
    noise = filtered(5402, 1100, 6700);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const envelope = t < 0.025 ? exp(-330 * (t % 0.0085)) : 0.77 * exp(-21 * (t - 0.025));
    const tint = 0.74 + 0.18 * sin(TAU * t * 957);
    out[i] = noise() * envelope * tint * release(t, 0.33, 0.06) * min(1, 2300 * t);
  }
  return out;
}
function hat(open) {
  const len = open ? 0.255 : 0.112;
  const out = wave(len),
    n = filtered(open ? 17211 : 99005, 6420, 16400);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const w = TAU * t;
    const partials = sin(6331 * w) + sin(7457 * w) + sin(9760 * w) + sin(11312 * w);
    const ring = partials * 0.048 * exp(-24 * t);
    out[i] =
      (n() * 1.5 + ring) * exp(-(open ? 16 : 61) * t) * min(1, 3900 * t) * release(t, len, 0.03);
  }
  return out;
}
function shake() {
  const out = wave(0.132),
    dust = filtered(17115, 3820, 12300);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    out[i] = dust() * (1 - exp(-88 * t)) * exp(-36 * t) * release(t, 0.132, 0.025);
  }
  return out;
}
function rim() {
  const out = wave(0.122),
    n = filtered(7312, 2710, 10500);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR,
      w = TAU * t;
    const hit = 0.56 * sin(448 * w) + 0.24 * sin(1004 * w) + 0.18 * sin(1733 * w);
    out[i] =
      (hit * exp(-61 * t) + n() * 0.72 * exp(-133 * t)) * min(1, t * 2100) * release(t, 0.122, 0.03);
  }
  return out;
}
function sweep() {
  const out = wave(1.48),
    source = noise(442);
  let low = 0,
    high = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR,
      progress = t / 1.48;
    const dry = source();
    const f = 0.035 + 0.82 * progress * progress;
    high += f * (dry - high);
    low += 0.08 * (high - low);
    out[i] = (high - low) * progress * progress * release(t, 1.48, 0.063);
  }
  return out;
}

function bass(mix, midi) {
  const out = wave(0.66),
    step = phase(midi),
    pick = filtered(73, 1200, 7200);
  const drive = [1.58, 1.5, 1.8][mix],
    fade = [3.4, 4.5, 2.65][mix];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const snap = exp(-[26, 18, 34][mix] * t);
    const x = step * i - 0.045 * snap;
    const root = sin(x + 0.115 * sin(2 * x) * snap);
    const harmonic =
      (0.19 + 0.22 * snap) * sin(2 * x + 0.35) + (0.13 + 0.12 * snap) * sin(3 * x + 0.25);
    const fret =
      mix === 1
        ? 0.23 * sin(4 * x) * snap +
          0.125 * sin(7 * x) * snap * exp(-4.5 * t) +
          0.096 * pick() * exp(-62 * t)
        : 0;
    const sub = mix === 2 ? 0.18 * sin(x * 1.003 + 0.24) + 0.12 * sin(4 * x + 0.45) * snap : 0;
    const clean = tanh(drive * (0.93 * root + harmonic + fret + sub));
    out[i] = clean * (1 - exp(-[89, 241, 70][mix] * t)) * exp(-fade * t) * release(t, 0.66, 0.095);
  }
  return out;
}

function lead(mix, midi) {
  const length = [0.69, 0.79, 0.94][mix];
  const out = wave(length),
    step = phase(midi);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR,
      x = i * step;
    const ping = exp(-19 * t);
    const lift = 1 - exp(-[780, 550, 475][mix] * t);
    let voice;
    if (mix === 0) {
      // A bright, short wavetable pluck with a quiet detuned double.
      voice =
        0.73 * sin(x + (0.64 * exp(-10 * t) + 0.1) * sin(2 * x)) +
        0.24 * sin(x * 1.004 + 0.31) +
        0.24 * sin(x * 2.002 + 0.26) * exp(-4 * t) +
        0.12 * sin(3 * x + 0.15) * ping;
      const edge =
        0.21 * sin(3.01 * x) +
        0.15 * sin(4.001 * x + 0.5) +
        0.11 * sin(5.003 * x + 0.1) +
        0.071 * sin(7 * x + 0.3);
      voice += edge * exp(-5.9 * t) + 0.086 * sin(2 * x * 0.995);
    } else if (mix === 1) {
      // Tine piano. Non-integer upper partials disappear after the attack.
      voice =
        0.82 * sin(x + (0.7 * exp(-12 * t) + 0.04) * sin(2.01 * x)) +
        0.18 * sin(x * 1.002 + 0.56) +
        (0.16 * sin(x * 3.98) + 0.115 * sin(x * 7.055)) * ping +
        0.19 * sin(x * 2.004 + 0.26) * exp(-4.4 * t);
      voice += 0.15 * sin(x * 2.97 + 0.41) * exp(-4 * t);
      voice *= 1 + 0.083 * sin(t * TAU * 5.15);
    } else {
      // Two soft FM voices phase against each other like struck glass.
      const z = 1.45 * exp(-16 * t) + 0.09;
      voice =
        0.52 * sin(x * 1.003 + z * sin(x * 2.006)) +
        0.47 * sin(x - z * 0.35 * sin(3 * x)) +
        0.145 * sin(2 * x) * exp(-2.9 * t) +
        0.145 * sin(x * 4.009) * ping;
    }
    out[i] = voice * lift * exp(-[5.25, 5.75, 4.87][mix] * t) * release(t, length, 0.08);
  }
  return out;
}
function pad(mix, midi) {
  const length = 2.27;
  const out = wave(length),
    step = phase(midi);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR,
      x = i * step;
    const detune = sin(2.4 * t) * 0.102;
    const middle =
      0.54 * sin(x + detune) + 0.31 * sin(x * 0.9968 + 0.2) + 0.21 * sin(x * 1.0037 + 0.5);
    const edge = 0.2 * sin(x * 2.004 + 0.5) + 0.12 * sin(3 * x) + 0.059 * sin(x * 4.01);
    const pulse = 0.14 * sin(x * 2 + 0.57) + 0.062 * sin(x * 5.02 + 0.31);
    const swell = 1 - exp(-[9.1, 5.8, 6.25][mix] * t);
    const envelope = swell * min(1, (length - t) / 0.325);
    let tone = middle;
    if (mix === 0) tone += edge * (0.91 + 0.25 * cos(6.28 * t));
    if (mix === 1) tone += pulse * 0.44;
    if (mix === 2) tone += edge * 0.76 + pulse * min(1, t);
    // A soft pump leaves space for transients at the beat.
    const duck = 0.7 + 0.3 * (1 - cos(2 * TAU * (t - 0.02))) * 0.5;
    out[i] = tone * envelope * duck;
  }
  return out;
}

function chord(mix, midi) {
  const out = wave(0.45),
    step = phase(midi);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR,
      x = i * step;
    const snap = exp(-16 * t);
    const wobble = 0.02 * sin(TAU * 5.5 * t);
    const glass = 0.7 * sin(x + wobble + 0.68 * snap * sin(2 * x)) + 0.3 * sin(x * 1.002 + 0.4);
    const harmonics = 0.21 * sin(2 * x) + 0.12 * sin(3 * x) + 0.06 * sin(5 * x);
    const guitar =
      0.34 * sin(2 * x + 0.05) + 0.23 * sin(3.003 * x + 0.25) + 0.155 * sin(4 * x) + 0.1 * sin(5 * x);
    const tone =
      mix === 1 ? 0.81 * glass + guitar * (0.35 + snap) : glass + harmonics * (0.73 + snap);
    const length = [8.3, 11.7, 9.8][mix];
    out[i] = tone * (1 - exp(-256 * t)) * exp(-length * t) * release(t, 0.45, 0.08);
  }
  return out;
}
function response(mix, midi, other = false) {
  const length = other ? 0.31 : 0.49;
  const out = wave(length),
    step = phase(midi);
  const pick = filtered(273, 1700, 7100);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR,
      x = step * i;
    const brightness = exp(-18 * t);
    const click = pick() * exp(-105 * t);
    let voice;
    if (other) {
      // Short mallet, lower and to the left of the answering voice.
      voice =
        0.68 * sin(x + 0.75 * brightness * sin(3 * x)) +
        0.31 * sin(x * 2.001 + 0.4) +
        0.29 * sin(x * 3.13) * brightness +
        0.33 * click;
    } else if (mix === 0) {
      voice =
        0.82 * sin(x + 0.41 * brightness * sin(2 * x)) +
        0.42 * sin(2 * x + 0.35) * exp(-4 * t) +
        0.13 * sin(4.013 * x) * brightness;
    } else if (mix === 1) {
      voice =
        0.7 * sin(x) +
        0.24 * sin(1.003 * x) +
        0.33 * sin(2 * x + 0.5) +
        0.24 * sin(4 * x) * brightness +
        0.22 * click;
    } else {
      voice =
        0.84 * sin(x - 0.6 * brightness * sin(2 * x)) +
        0.3 * sin(2.015 * x) * exp(-5 * t) +
        0.21 * sin(x * 4.2 + 0.67) * brightness;
    }
    const env = min(1, t * 340) * exp(-(other ? 18 : 10.6) * t);
    out[i] = voice * env * release(t, length, 0.055);
  }
  return out;
}

export function cue(kind, midi = 79) {
  const tick = kind === 'count',
    good = kind === 'tick',
    soft = kind === 'soft',
    miss = kind === 'miss';
  const length = tick ? 0.126 : good || soft ? 0.09 : miss ? 0.11 : 0.34;
  const out = wave(length),
    step = phase(midi),
    n = filtered(945, 1450, 7200);
  for (let i = 0; i < out.length; i++) {
    const t = i / SR,
      x = step * i;
    let tone;
    if (tick) tone = 0.68 * sin(x) + 0.33 * sin(2 * x) + 0.38 * n();
    else if (good || soft) tone = 0.49 * sin(x) + 0.15 * sin(x * 2.2) + 0.46 * n();
    else if (miss) tone = 0.42 * sin(TAU * t * (162 - 340 * t)) + 0.24 * n();
    else tone = 0.87 * sin(x + 0.14 * sin(x * 2)) + 0.24 * sin(x * 2.01);
    out[i] =
      tone *
      exp(-(tick ? 40 : miss ? 32 : good || soft ? 57 : 13) * t) *
      release(t, length, 0.03) *
      min(1, t * 640);
  }
  return out;
}

export class Bank {
  constructor(mix) {
    this.mix = mix;
    this.memory = new Map();
  }
  get(name, midi = 0) {
    const key = name + ':' + midi;
    if (this.memory.has(key)) return this.memory.get(key);
    const mix = this.mix;
    let data;
    switch (name) {
      case 'kick':
        data = kick(mix);
        break;
      case 'snare':
        data = snare(mix);
        break;
      case 'clap':
        data = clap();
        break;
      case 'hat':
        data = hat(false);
        break;
      case 'open':
        data = hat(true);
        break;
      case 'shake':
        data = shake();
        break;
      case 'rim':
        data = rim();
        break;
      case 'sweep':
        data = sweep();
        break;
      case 'bass':
        data = bass(mix, midi);
        break;
      case 'lead':
        data = lead(mix, midi);
        break;
      case 'pad':
        data = pad(mix, midi);
        break;
      case 'chord':
        data = chord(mix, midi);
        break;
      case 'answer':
        data = response(mix, midi, false);
        break;
      case 'partner':
        data = response(mix, midi, true);
        break;
      default:
        throw Error('Unknown instrument.');
    }
    if (this.memory.size >= 86) this.memory.delete(this.memory.keys().next().value);
    this.memory.set(key, data);
    return data;
  }
}
