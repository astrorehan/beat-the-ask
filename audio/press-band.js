// Session chart for a newly pressed record. A section is eight bars (16 s).
// The main section doubles as the game. Every cue comes from the selected
// mix, asset and the 32 signed lanes, including the drummer's turnarounds.
import { TRANSPOSE, pitch } from './score.js';

const chords = [
  [33, 48, 52, 55, 59, 64],
  [29, 48, 52, 55, 57, 60],
  [36, 47, 52, 55, 60, 62],
  [31, 48, 50, 55, 57, 64],
  [33, 48, 52, 55, 60, 64],
  [29, 45, 52, 55, 60, 64],
  [28, 47, 52, 55, 60, 64],
  [31, 45, 50, 55, 60, 62],
];
const alternate = [
  [29, 48, 52, 55, 57, 60],
  [33, 47, 52, 55, 60, 64],
  [31, 47, 50, 55, 60, 64],
  [38, 48, 52, 53, 57, 60],
];
const four = [0, 4, 8, 12];
const kicks = [
  [four, four, four, [0, 4, 8], four, four, [0, 4, 8, 11, 12], [0, 4, 8, 12, 15]],
  [
    [0, 6, 11],
    [0, 3, 7, 10, 14],
    [0, 6, 8, 11],
    [0, 3, 9],
    [0, 7, 10, 13],
    [0, 6, 11, 14],
    [0, 3, 10, 14],
    [0, 6, 9, 10],
  ],
  [
    [0, 6, 12],
    [0, 5, 11, 14],
    [0, 6, 10],
    [0, 7, 10],
    [0, 6, 9, 12],
    [0, 5, 10, 15],
    [0, 6, 10],
    [0, 7, 12],
  ],
];
// [sixteenth, interval above bass, gate in sixteenths, dynamic]
const bassLines = [
  [
    [
      [0, 0, 3, 1],
      [6, 0, 1.5, 0.84],
      [9, 7, 0.82, 0.5],
      [10, 12, 1.66, 0.81],
      [14, 0, 1.78, 0.92],
    ],
    [
      [0, 0, 2.6, 1],
      [3, 12, 0.85, 0.72],
      [6, 7, 1.64, 0.86],
      [10, 0, 1.87, 1],
      [13, 0, 0.86, 0.5],
      [14, 12, 1.23, 0.82],
    ],
    [
      [0, 0, 1.66, 1],
      [2, 12, 1.27, 0.73],
      [6, 0, 1.6, 0.92],
      [9, 0, 0.8, 0.61],
      [10, 12, 1.61, 0.76],
      [14, 7, 1.35, 0.8],
    ],
  ],
  [
    [
      [0, 0, 2.94, 1],
      [3, 12, 0.84, 0.66],
      [6, 0, 1.6, 0.93],
      [8, 0, 1.32, 0.71],
      [10, 7, 0.85, 0.57],
      [11, 12, 1.56, 0.92],
      [14, 0, 1, 0.78],
    ],
    [
      [0, 0, 1.68, 1],
      [3, 7, 0.92, 0.83],
      [6, 12, 1.12, 0.79],
      [7, 0, 1.88, 1],
      [10, 0, 1.63, 0.92],
      [13, 7, 0.8, 0.69],
      [14, 12, 0.9, 0.77],
    ],
    [
      [0, 0, 2.4, 1],
      [4, 0, 0.84, 0.59],
      [6, 7, 1.54, 0.91],
      [9, 12, 1.73, 0.86],
      [11, 0, 1.5, 0.94],
      [14, 7, 1.4, 0.64],
    ],
  ],
  [
    [
      [0, 0, 4.3, 1],
      [6, 7, 1.78, 0.75],
      [8, 12, 2.12, 0.78],
      [12, 0, 3.49, 0.94],
    ],
    [
      [0, 0, 3.8, 1],
      [5, 12, 1.65, 0.71],
      [8, 7, 2.09, 0.65],
      [11, 0, 2.1, 0.9],
      [14, 0, 1.47, 0.72],
    ],
    [
      [0, 0, 3.4, 1],
      [6, 7, 1.59, 0.78],
      [9, 0, 3.61, 1],
      [14, 12, 1.53, 0.67],
    ],
  ],
];
// Envelope per section. Intro, lift, market, first part, breakdown,
// second part, final duet, coda. Leave the guest passages open.
const scenes = [
  [0.55, 0.67, 0.89, 0.46],
  [0.93, 0.93, 1, 0.72],
  [1, 1, 1, 1],
  [0.91, 0.94, 0.76, 0.55],
  [0.45, 0.58, 1.12, 0.46],
  [0.98, 1, 0.73, 0.48],
  [1, 1, 0.79, 0.83],
  [0.75, 0.79, 0.82, 0.64],
];

export function pressBand(score, section, put) {
  const { mix, lanes, asset } = score;
  const [beat, low, chord, theme] = scenes[section];
  const intro = section === 0,
    breakdown = section === 4,
    outro = section === 7;
  const guests = [3, 5, 6].includes(section);
  const swing = [0.004, 0.019, 0.009][mix],
    trans = TRANSPOSE[asset];
  for (let bar = 0; bar < 8; bar++) {
    const start = bar * 2,
      index = bar * 4;
    const lane = lanes[index + 1],
      turn = lanes[index + 3];
    const pick = (lane + bar + section) % 3;
    const straight = (u) => start + u * 0.125;
    const clock = (u) => straight(u) + (u % 2 ? swing : 0);
    const [root, ...notes] = (breakdown ? alternate[bar % 4] : chords[bar]).map((n) => n + trans);
    const air = (intro && bar < 4) || (breakdown && bar < 6) || (outro && bar > 3);
    const final = outro && bar === 7;
    const pause =
      (bar === 3 && section !== 6) || (bar === 7 && (intro || breakdown || section === 3));
    const plays = (u) => !final && (!pause || u < 12);
    const drum = (kind, u, gain, pan = 0, room = 0.12, dt = 0, tune = 0) => {
      if (!plays(u)) return;
      put(kind, 60 + tune, clock(u) + dt, gain * beat, pan, room);
    };
    if (!air || (intro && bar > 1) || (breakdown && bar === 5)) {
      for (const u of kicks[mix][bar]) {
        const down = u % 4 === 0;
        if (air && u % 8) continue;
        drum(
          'kick',
          u,
          (down ? 0.26 : 0.197) * (u === 0 ? 1.03 : 1),
          0,
          0.008,
          0,
          mix === 2 ? -2 : 0,
        );
      }
      for (const u of mix === 2 ? [8] : [4, 12]) {
        const lag = [0.005, 0.012, 0.018][mix];
        drum('snare', u, [0.08, 0.105, 0.101][mix], 0.06, 0.284, lag, [0, 1, -2][mix]);
        drum('clap', u, mix === 1 ? 0.04 : 0.064, -0.22, 0.33, lag + 0.002);
        if (mix === 1) drum('rim', u, 0.042, 0.39, 0.17, lag - 0.005);
      }
      for (const u of [
        [7, 15],
        [3, 10],
        [6, 11, 15],
        [5, 9, 14],
      ][turn]) {
        drum('ghost', u, mix === 0 ? 0.016 : 0.03, u < 8 ? -0.19 : 0.27, 0.23, 0.004, 1);
      }
    }
    for (let u = 0; u < 16; u++) {
      const off = u % 4 === 2;
      if (air && !off && !(breakdown && bar >= 4)) continue;
      if (
        u % 2 &&
        !((mix === 1 && (u + lane) % 3) || (u === 7 && bar % 2) || (u === 15 && turn === 3))
      )
        continue;
      const style = off
        ? mix === 2
          ? 'hatLift'
          : u % 8 === 6
            ? 'open'
            : 'hatLift'
        : u % 2
          ? 'hatSoft'
          : 'hat';
      drum(
        style,
        u,
        (off ? 0.03 : u % 2 ? 0.012 : 0.019) * (mix === 2 ? 0.83 : 1),
        u % 2 ? -0.36 : 0.33,
        0.22,
        0.003,
        bar % 2 ? -1 : 0,
      );
      if (!air && (u % 2 === 0 || mix === 1))
        drum('shake', u, u % 2 ? 0.006 : 0.012, -0.51, 0.13, -0.046);
    }
    if (!air && mix !== 2) {
      for (const u of [
        [3, 9, 11],
        [5, 7, 10],
        [3, 6, 13],
        [7, 11, 15],
      ][lane]) {
        drum('bongo', u, mix === 1 ? 0.027 : 0.017, 0.48, 0.38, -0.003, turn % 2 ? -3 : 0);
        if (mix === 1 || bar % 2) drum('mute', u, 0.033, -0.47, 0.3, 0.002);
      }
    }
    if ((bar === 0 || (bar === 4 && section === 6)) && !air)
      drum('crash', 0, 0.036, -0.37, 0.48, 0.006, section % 2 ? 0 : 2);
    if ((bar === 7 || pause) && !outro) {
      const roll = pause ? [10, 11, 13, 14, 15] : turn % 2 ? [11, 13, 14] : [10, 12, 15];
      for (const [i, u] of roll.entries()) {
        const pan = 0.48 - i * 0.19;
        const load = 0.022 + 0.009 * i;
        put(
          i === 0 ? 'ghost' : 'tom',
          60 + [2, 4, 0, -3, -5][i],
          clock(u) + 0.007,
          load * beat,
          pan,
          0.27,
        );
      }
    }
    if (final) {
      // End on the tonic. Give the last chord enough time to ring away.
      for (const [i, n] of [45, 52, 55, 59, 60, 64, 69].entries())
        put(
          'piano',
          n + trans,
          start + i * 0.021,
          0.061 * (i === 0 ? 0.84 : 1),
          (i - 3) * 0.22,
          0.91,
          0.49,
        );
      put('bass', 33 + trans, start + 0.007, 0.119, 0, 0.14, 0.5);
      put('crash', 56, start + 0.033, 0.021, 0.4, 0.74);
      continue;
    }
    if (!air || (intro && bar >= 2) || (breakdown && bar >= 4)) {
      for (const [u, delta, g, v] of bassLines[mix][pick]) {
        if (!plays(u) || (air && u >= 4)) continue;
        const glide = u === 14 && bar % 2 && turn === 1;
        const n = glide ? chords[(bar + 1) % 8][0] + trans - 1 : root + delta;
        put(
          'bass',
          n,
          clock(u) + (u % 4 === 0 ? 0.018 : 0.005),
          low * (mix === 1 ? 0.119 : 0.107) * v,
          0,
          0.04,
          g * 0.125,
        );
      }
    } else if (breakdown || outro) put('bass', root + 12, start + 0.024, 0.055, 0, 0.21, 0.36);

    // Two hands on different instruments. The answering line quotes a
    // fragment of this bar's market contour in a lower register.
    const backing = ['rhodes', 'guitar', 'rhodes'][mix];
    const span =
      mix === 0
        ? [2, 6, 10, 14]
        : mix === 1
          ? [
              [2, 5, 10, 13],
              [1, 6, 9, 14],
              [3, 7, 10, 15],
            ][pick]
          : [0, 6, 12];
    const cut = air
      ? [0, 7, 12]
      : section === 3
        ? [2, 10]
        : section === 1
          ? [2, 7, 10, 13]
          : section === 5
            ? [3, 6, 11, 14]
            : span;
    for (const [i, u] of cut.entries()) {
      if (!plays(u) || (guests && i === 1 && bar % 2)) continue;
      const shape = i % 2 === 0 ? [0, 1, 3, 4] : [1, 2, 3];
      for (const j of shape) {
        const n = notes[j] + (air && i === 1 ? 12 : 0);
        const pan = (j % 2 === 0 ? -1 : 1) * (0.37 + j * 0.09);
        const strum = ((i + turn) % 2 === 0 ? j : 4 - j) * (mix === 1 ? 0.0042 : 0.0023);
        const gain = (i % 2 ? 0.028 : 0.041) * chord * (air ? 1.17 : 1);
        put(
          air ? 'piano' : backing,
          n,
          clock(u) + strum + 0.003,
          gain,
          pan,
          air ? 0.61 : 0.35,
          air ? 0.344 : mix === 2 ? 0.352 : mix === 1 ? 0.09 : 0.145,
        );
      }
    }
    for (const [i, n] of [notes[1], notes[3], notes[4]].entries()) {
      const pan = (i === 1 ? 1 : -1) * 0.64;
      put('felt', n, start + i * 0.011, 0.028 * chord, pan, 0.66, 0.428);
    }
    if ((!guests || bar % 4 === 3) && section !== 1 && !breakdown) {
      const response = mix === 0 ? 'guitar' : mix === 1 ? 'rhodes' : 'piano';
      const line = air ? [3, 5, 8, 11, 14] : mix === 1 ? [3, 6, 11] : [3, 9, 14];
      for (const [j, u] of line.entries()) {
        if (!plays(u) || (!air && (bar + j + lane) % 4 === 0)) continue;
        const src = index + ((j + turn) % 4);
        const n = pitch(asset, src, lanes[src]) - (air && j % 3 === 1 ? 0 : 12);
        const t = clock(u) + 0.009 + (j % 2) * 0.006;
        const pan = j % 2 === 0 ? -0.38 : 0.4;
        const volume = (air ? 0.068 : 0.045) * chord;
        put(response, n, t, volume, pan, 0.42, j % 2 ? 0.117 : 0.205);
        put(response, n, t + 0.375, volume * 0.31, -pan, 0.63, 0.121);
      }
    }
    // A string section opens out into the chorus. Offset the bows and
    // reverse their motion at the break so the register can turn over.
    const strings =
      [0.034, 0.039, 0.041, 0.028, 0.054, 0.019, 0.044, 0.027][section] * [1, 0.72, 1.18][mix];
    const chordTones = bar % 2 === 0 ? [0, 2, 3] : [1, 2, 4];
    if (section !== 5 || bar >= 4) {
      for (const [i, j] of chordTones.entries()) {
        const n = notes[j] + (i === 2 || (breakdown && i === 1) ? 12 : 0);
        const t =
          start + (section === 3 ? 0.481 : section === 5 ? 0.767 : 0.011) + [0.01, 0.044, 0.072][i];
        const vol = strings * (i === 2 ? 0.83 : 1);
        const pan = [-0.68, 0.63, 0.16][i];
        const length = (bar % 2 === 0 ? 1.37 : 1.08) * (section === 5 ? 0.7 : 1);
        put('strings', n, t, vol, pan, 0.66, length);
        if (bar % 2 === 1 && !guests && !pause)
          put('strings', n, t + 1.23, vol * 0.73, -pan, 0.74, 0.439);
      }
    }
    if (mix === 1 || section === 1 || breakdown || (mix === 2 && section === 7))
      interlude(score, section, bar, put);
    // Section two always contains an exact copy of all 32 source onsets.
    for (let i = 0; i < 4; i++) {
      if ((air && (i + turn) % 2) || (pause && i === 3 && section !== 2)) continue;
      const n = index + i;
      put('market', pitch(asset, n, lanes[n]), straight(i * 4), theme, 0, 0, 0, n);
    }
  }
}

// Rhythmic call and response. The last market note chooses the resolution.
// No player notes are fabricated here. This is part of the backing stem.
const lines = [
  [
    [0.208, 0, 0.082, 0.65],
    [0.327, 2, 0.097, 0.68],
    [0.451, 4, 0.474, 0.98],
    [1.185, 3, 0.11, 0.6],
    [1.345, 2, 0.295, 0.88],
  ],
  [
    [0.011, 1, 0.295, 0.91],
    [0.457, 0, 0.113, 0.56],
    [0.689, 2, 0.54, 0.91],
    [1.392, 3, 0.162, 0.85],
    [1.629, 4, 0.175, 0.69],
  ],
  [
    [0.115, 4, 0.474, 1],
    [0.702, 3, 0.21, 0.72],
    [1.077, 1, 0.138, 0.62],
    [1.342, 0, 0.523, 0.84],
  ],
  [
    [0.218, 0, 0.12, 0.62],
    [0.406, 1, 0.174, 0.82],
    [0.698, 3, 0.524, 1.02],
  ],
];
function interlude(score, section, bar, put) {
  const { asset, lanes, mix } = score;
  const sparse = [3, 5, 6].includes(section);
  if (sparse && ![3, 7].includes(bar)) return;
  if ((section === 0 && bar < 4) || (section === 7 && bar > 4)) return;
  const i = 4 * bar;
  const notes = section === 4 ? alternate[bar % 4] : chords[bar];
  const scale = notes.slice(1).map((n) => n + TRANSPOSE[asset] + 12);
  const last = pitch(asset, i + 3, lanes[i + 3]);
  const which = (bar + lanes[i] + (section === 4 ? 1 : 0)) % 4;
  const line = lines[which];
  const strong = section === 1 || section === 4;
  const level = (strong ? 0.102 : sparse ? 0.059 : 0.082) * (mix === 2 ? 0.84 : 1);
  for (const [j, [dt, slot, gate, dynamic]] of line.entries()) {
    if ((!strong && bar % 2 === 0 && j < 2) || (sparse && j > 2)) continue;
    const t = bar * 2 + dt;
    const midi =
      j === line.length - 1 && Math.abs(last - scale[slot]) < 8 && section !== 4 ? last : scale[slot];
    const volume = level * dynamic;
    put('sax', midi, t, volume, 0.136, 0.41, gate);
    put('sax', midi, t + 0.375, volume * 0.19, -0.73, 0.64, gate);
  }
}
