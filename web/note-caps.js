import { KEYS } from '../shared/rules.js';
import { KEYSKIN, shapePath } from './market.js';
import { gradient, segment } from './track-paint.js';

const stamps = shapePath.map((d) => new Path2D(d));
const ink = '#0b0c12';
const shadows = ['#16699e', '#7a449e', '#267c55', '#ae482d'];

// Paint once at the largest projected size. Live frames only scale the image.
// A small amount of oversampling keeps the bevel crisp between device pixels.
function image(w, h, scale, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  c.translate(w / 2, h / 2);
  paint(c);
  return { image: canvas, w, h };
}
function contour(w, h, top = 0) {
  const outline = new Path2D();
  const radius = Math.min(h * 0.235, w * 0.13);
  outline.roundRect(-w / 2, top - h / 2, w, h, radius);
  return outline;
}

// Read the same packaged atlas as the physical keys, including on file://.
// Decode once outside the frame loop. The portable and online builds use
// different URLs. Until the image is decoded the painted keys are complete.
let loading;
export function loadTops(instrument) {
  if (!loading) {
    const src = getComputedStyle(instrument).getPropertyValue('--wide-caps').trim();
    const match = /^url\(["']?([^"')]+)["']?\)$/.exec(src);
    if (!match) return Promise.resolve(null);
    const img = new Image();
    img.src = match[1];
    loading = img.decode().then(
      () => img,
      () => null,
    );
  }
  return loading;
}

function symbol(c, lane, diameter, x, y) {
  const k = diameter / 24;
  c.save();
  c.translate(x - diameter / 2, y - diameter / 2);
  c.scale(k, k);
  c.fill(stamps[lane]);
  c.restore();
}
function makeNote(c, v, lane, w, h, tops) {
  const key = KEYSKIN[lane],
    dark = shadows[lane],
    s = v.scale;
  const x = w * 0.5,
    y = h * 0.5;
  const body = contour(w, h * 0.97);
  c.fillStyle = dark;
  c.shadowColor = '#030305c9';
  c.shadowBlur = 5 * s;
  c.shadowOffsetY = 6 * s;
  c.fill(body);
  c.shadowColor = 'transparent';
  c.strokeStyle = '#08080d';
  c.lineWidth = 2 * s;
  c.stroke(body);
  if (tops) {
    const tile = tops.naturalWidth / 4;
    c.drawImage(tops, tile * lane, 0, tile, tops.naturalHeight, -x, -y, w, h);
  } else {
    const face = contour(w, h * 0.88, -h * 0.06);
    c.fillStyle = gradient(c, 0, -y, 0, y, ['#ffffff', key, key, dark]);
    c.fill(face);
    c.strokeStyle = '#ffffffe6';
    c.lineWidth = 1.2 * s;
    c.stroke(face);
  }
  c.save();
  c.clip(body);
  c.fillStyle = gradient(c, -x, -y, x, y, [
    '#ffffff39',
    [0.3, '#ffffff09'],
    [0.32, '#ffffff41'],
    [0.485, '#ffffff14'],
    [0.49, '#ffffff00'],
    [1, '#ffffff00'],
  ]);
  c.fillRect(-x, -y, w, h);
  // Polished edge and tiny recessed notches catch light, even at the horizon.
  segment(c, -x * 0.7, -y + 2 * s, x * 0.63, -y + 2 * s, '#ffffffa3', s * 0.9);
  c.lineCap = 'round';
  if (w > 58 && h > 21) {
    for (const side of [-1, 1]) {
      const t = side * x * 0.766;
      const r = Math.min(s * 1.9, h * 0.049);
      c.beginPath();
      c.arc(t, -h * 0.072, r, 0, Math.PI * 2);
      c.fillStyle = dark + '9d';
      c.fill();
      c.strokeStyle = '#ffffff8c';
      c.lineWidth = 0.78 * s;
      c.stroke();
    }
  }
  c.restore();
  // The stamp includes the physical binding when there's space. The shape is
  // always present, including on narrow lanes and at the far end of the track.
  const letters = w >= 70 && h >= 29;
  const size = Math.min(h * 0.58, w * (letters ? 0.254 : 0.37));
  const y0 = -h * 0.094;
  if (letters) {
    const font = Math.min(h * 0.49, w * 0.226);
    c.font = `810 ${font}px Geist, Outfit, Arial, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffffaa';
    c.fillText(KEYS[lane], size * 0.53, y0 + s * 1.55);
    c.fillStyle = ink;
    c.fillText(KEYS[lane], size * 0.53, y0 + s * 0.42);
  }
  const dx = letters ? -size * 0.5 : 0;
  c.fillStyle = '#ffffffad';
  symbol(c, lane, size, dx, y0 + s * 1.3);
  c.fillStyle = ink;
  symbol(c, lane, size, dx, y0);
}

// The outline stays fixed. The playhead runs through the exact centre.
function makeTarget(c, v, lane, w, h) {
  const key = KEYSKIN[lane],
    s = v.scale;
  const slot = contour(w * 1.02, h);
  c.fillStyle = '#080809bf';
  c.fill(slot);
  c.strokeStyle = key + '8f';
  c.lineWidth = 1.5 * s;
  c.stroke(slot);
  c.save();
  c.clip(slot);
  c.fillStyle = gradient(c, 0, -h * 0.54, 0, h * 0.54, [key + '16', '#f8f7ff20', key + '13']);
  c.fill(slot);
  c.strokeStyle = key + '32';
  c.lineWidth = s;
  c.stroke(contour(w - 6 * s, h - 6 * s));
  c.restore();
  for (const d of [-1, 1]) {
    const x = d * w * 0.5;
    segment(c, x, -h * 0.16, x, h * 0.16, key, 2.5 * s);
    const left = d > 0 ? x - w * 0.1 : x + w * 0.1;
    segment(c, left, -h * 0.45, left - d * 0.084 * w, -h * 0.45, key + 'b5', 1.8 * s);
    segment(c, left, h * 0.45, left - d * 0.084 * w, h * 0.45, key + 'b5', 1.8 * s);
  }
}

function flare(c, w, h, tone) {
  c.scale(w / 2, h / 2);
  const light = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, '#ffffffe8');
  light.addColorStop(0.18, tone + 'b5');
  light.addColorStop(0.48, tone + '40');
  light.addColorStop(1, tone + '00');
  c.fillStyle = light;
  c.fillRect(-1, -1, 2, 2);
}

export function makeCaps(v, dpr, tops) {
  const w = v.laneWidth * 0.805,
    h = v.thickness;
  const res = Math.max(1.4, Math.min(dpr + 0.44, 2.5));
  return KEYSKIN.map((tone, lane) => {
    const note = image(w * 1.32, h * 1.87, res, (c) => makeNote(c, v, lane, w, h, tops));
    const target = image(w * 1.2, h * 1.3, res, (c) => makeTarget(c, v, lane, w, h));
    const light = image(160, 80, 1, (c) => flare(c, 160, 80, tone));
    return { note, target, light };
  });
}
export function blit(c, sprite, x, y, scale = 1) {
  const w = sprite.w * scale,
    h = sprite.h * scale;
  c.drawImage(sprite.image, x - w * 0.5, y - h * 0.5, w, h);
}
