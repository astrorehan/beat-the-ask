import { KEYSKIN } from './market.js';
import { clamp, laneScale, laneX } from './perspective.js';

export function path(c, points) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
  c.closePath();
}
export function gradient(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [index, color] of stops.entries()) {
    if (Array.isArray(color)) g.addColorStop(...color);
    else g.addColorStop(index / (stops.length - 1), color);
  }
  return g;
}
export function segment(c, x0, y0, x1, y1, tone, size = 1) {
  c.strokeStyle = tone;
  c.lineWidth = size;
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}

// Between two lane boundaries, in perspective. The pads themselves have a
// straight front so that all four remain the same width.
export function strip(c, v, from, to, top, bottom, fill) {
  path(c, [
    [laneX(v, from, top), top],
    [laneX(v, to, top), top],
    [laneX(v, to, bottom), bottom],
    [laneX(v, from, bottom), bottom],
  ]);
  c.fillStyle = fill;
  c.fill();
}

function bed(c, v) {
  const { height: h, mark: y, scale: s } = v;
  const floor = gradient(c, 0, 0, 0, h, [
    '#151518fb',
    [0.23, '#0a0a0cfc'],
    [0.71, '#101013fe'],
    [y / h, '#1b1b20'],
    [0.99, '#090a12'],
  ]);
  strip(c, v, -0.5, 3.5, 0, y, floor);
  c.fillStyle = floor;
  c.fillRect(v.rail, y, v.width - v.rail * 2, h - y);
  for (let i = 0; i < 4; i++) {
    const key = KEYSKIN[i];
    const surface = gradient(c, 0, 0, 0, h, [
      key + '07',
      [0.18, key + '15'],
      [0.36, key + '0d'],
      [0.62, key + '12'],
      [y / h, key + '30'],
      [1, key + '06'],
    ]);
    strip(c, v, i - 0.48, i + 0.48, 0, y, surface);
    strip(c, v, i - 0.48, i + 0.48, y, h, surface);
    strip(c, v, i - 0.48, i - 0.28, 0, y, '#fffaff03');
    strip(c, v, i + 0.33, i + 0.48, 0, y, '#05051019');
    strip(c, v, i - 0.48, i + 0.48, y, h, '#08091072');
    // Fine pinstripes etched into the glass. Keep the middle quiet.
    for (const d of [-1, 1]) {
      const x = i + d * 0.418;
      const light = gradient(c, 0, 0, 0, y, ['#ffffff00', key + '12', key + '29', key + '46']);
      segment(c, laneX(v, x, 0), 0, laneX(v, x, y), y, light, 0.7 * s);
    }
  }
  // Fixed lightbox reflections on the glass. Only the notes and the
  // music-synchronized guides above this layer need to move.
  const x = (lane, p) => laneX(v, lane, p * y);
  const reflection = (from, to, alpha) => {
    path(c, [
      [x(-0.48, from), y * from],
      [x(3.48, to), y * to],
      [x(3.48, to + 0.15), y * (to + 0.15)],
      [x(-0.48, from + 0.15), y * (from + 0.15)],
    ]);
    c.fillStyle = gradient(c, 0, y * to, v.width, y * from, [
      '#ffffff00',
      '#ffffff' + alpha,
      '#ffffff00',
    ]);
    c.fill();
  };
  reflection(0.61, 0.13, '09');
  reflection(0.79, 0.31, '04');
  const shine = gradient(c, 0, 0, 0, h, [
    '#ded9ff27',
    [0.08, '#d9bfd643'],
    [0.4, '#b6b1d022'],
    [0.67, '#aec0d543'],
    [y / h, '#e9deff78'],
    [1, '#f3dbff0a'],
  ]);
  for (let i = 0.5; i <= 2.5; i++) {
    const a = laneX(v, i, 0),
      b = laneX(v, i, y);
    segment(c, a, 0, b, y, '#04030ea9', 4.5 * s);
    segment(c, a + s, 0, b + s, y, shine, 1.5 * s);
    segment(c, a - s, 0, b - s, y, '#cccfff2a', 0.75 * s);
    segment(c, b, y, b, h, shine, s);
  }
}

// One machined side rail. Draw the other with a horizontal reflection.
function rail(c, v) {
  const { scale: s, rail: edge, mark: y, height: h } = v;
  const top = laneX(v, -0.5, 0);
  const guides = [0, 0.09, 0.18, 0.29, 0.51, 0.71, 0.8, 0.91, 1];
  const colors = [
    '#090914dc',
    '#75777d',
    '#1d1e23',
    '#dedee1',
    '#464748',
    '#141419',
    '#7d7c7e',
    '#101012',
  ];
  for (let i = 0; i < colors.length; i++) {
    const a = guides[i] * edge,
      b = guides[i + 1] * edge;
    const topA = top - v.far * (edge - a),
      topB = top - v.far * (edge - b);
    // Fractional overlap seals the bevels on retina and fractional DPR.
    path(c, [
      [topA - 0.5, 0],
      [topB + 0.4, 0],
      [b + 0.4, y],
      [b + 0.4, h],
      [a - 0.4, h],
      [a - 0.4, y],
    ]);
    c.fillStyle = colors[i];
    c.fill();
  }
  const line = (r) => edge * r;
  const startTop = top - edge * v.far * 0.32;
  const sheen = gradient(c, 0, 0, 0, y, [
    '#fff3e610',
    '#fff8dd72',
    '#ffda94aa',
    '#ffbb7475',
    '#fff9d8e8',
  ]);
  segment(c, startTop, 0, line(0.68), y, sheen, 1.35 * s);
  const stride = Math.max(7, y / 60);
  for (let i = 0; i < y - 18 * s; i += stride) {
    const x = laneX(v, -0.5, i);
    const n = Math.round(i / stride);
    const t = laneScale(v, i);
    const major = n % 4 === 0;
    const x1 = x - edge * 0.61 * t,
      x2 = x - edge * (major ? 0.92 : 0.78) * t;
    segment(c, x1, i, x2, i, major ? '#ffebc879' : '#ffefd54a', major ? 1.1 * s : 0.86 * s);
  }
  // Countersunk screw at the near end.
  const x0 = edge * 0.44,
    y0 = h - 9 * s;
  c.beginPath();
  c.arc(x0, y0, 2.45 * s, 0, Math.PI * 2);
  c.fillStyle = '#13101b';
  c.fill();
  c.strokeStyle = '#eddbcf60';
  c.lineWidth = s * 0.75;
  c.stroke();
  segment(c, x0 - s, y0 + s, x0 + s, y0 - s, '#888390', 0.7 * s);
}

export function paintTrack(c, v) {
  c.clearRect(0, 0, v.width, v.height);
  bed(c, v);
  rail(c, v);
  c.save();
  c.translate(v.width, 0);
  c.scale(-1, 1);
  rail(c, v);
  c.restore();
  const { mark: y, height: h, width: w, rail: edge } = v;
  const cap = gradient(c, 0, 0, 0, Math.min(y * 0.28, 118), ['#161427ac', '#13142438', '#100f2200']);
  strip(c, v, -0.5, 3.5, 0, y, cap);
  segment(c, laneX(v, -0.5, 0), 0.8, laneX(v, 3.5, 0), 0.8, '#ffe9c490', 1.4);
  segment(c, edge, h - 1, w - edge, h - 1, '#c4beda32', 1.4);
}

// The outside lights grow by one step per clean hit. This is confined to
// the fixed rails. Even the longest streak leaves the notes unobstructed.
export function streak(c, v, combo, pulse) {
  const { mark, scale: s, rail: r, width } = v;
  if (combo < 1) return;
  const len = (mark * 0.905) / 32;
  const count = Math.min(32, combo);
  const y0 = mark * 0.95;
  const level =
    combo >= 24 ? '#ffe286' : combo >= 16 ? '#ffbc5b' : combo >= 8 ? '#7ceaba' : '#f7f5ec';
  const edge = (y) => laneX(v, -0.5, y) - r * laneScale(v, y) * 0.36;
  const light = (y0, y1, tone, weight) => {
    const a = edge(y0),
      b = edge(y1);
    segment(c, a, y0, b, y1, tone, weight);
    segment(c, width - a, y0, width - b, y1, tone, weight);
  };
  for (let i = 0; i < count; i++) {
    const from = y0 - len * i;
    const to = from - len * (i % 8 === 7 ? 0.6 : 0.84);
    light(from, to, level, (i === count - 1 ? 3.4 : 2.2) * s * laneScale(v, from));
  }
  if (pulse < 0 || pulse >= 1) return;
  const step = mark * 0.94 * (1 - pulse);
  const w = 3.7 * s * laneScale(v, step);
  const length = Math.min(100, mark * 0.29);
  const end = clamp(step + length, 0, mark);
  const trail = gradient(c, 0, step, 0, step + length, ['#fff6dd', '#ffb852a8', '#ffca5100']);
  light(step, end, trail, w);
  light(step, Math.min(step + 3, mark), '#fff', w * 1.8);
}
