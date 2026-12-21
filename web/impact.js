import { KEYSKIN } from './market.js';
import { clamp, laneX } from './perspective.js';
import { path, segment } from './track-paint.js';

const TAU = 2 * Math.PI;
const alpha = (t) => Math.max(0, 1 - t) ** 1.56;

// Store velocities at impact. Rendering a frame twice or missing one never
// changes a trajectory. Score and timing have no dependency on this effect.
export function burst(lane, grade, at, combo) {
  const perfect = grade === 2;
  const milestone = grade > 0 && combo >= 8 && combo % 8 === 0;
  const count = grade === 0 ? 0 : milestone ? 34 : perfect ? 22 : 11;
  const particles = [];
  const color = KEYSKIN[lane];
  const life = grade === 0 ? 260 : perfect ? 532 : 447;
  for (let j = 0; j < count; j++) {
    const f = (j * 13 + lane * 17 + combo * 7) % 23;
    const a = ((j * 2.39996 + lane * 0.17) % (Math.PI * 0.92)) - Math.PI * 0.46;
    const speed = 1.9 + f * 0.169;
    const kind = j % 5;
    const y = Math.cos(a) * speed;
    particles.push({
      dx: Math.sin(a) * speed * 0.9,
      dy: kind === 4 ? -0.42 * y : y * 1.32,
      rotation: f * 0.423,
      turn: (j % 2 === 0 ? -1 : 1) * (f * 0.21 + 1.8),
      color:
        j % 4 === 0
          ? '#fffde8'
          : perfect && (j % 3 === 0 || (milestone && j % 2 === 0))
            ? '#ffd565'
            : color,
      size: 1.1 + f * 0.055,
      kind,
    });
  }
  return { lane, at, life, grade, color, particles, milestone };
}

function glint(c, x, y, w, h, k, down = h) {
  path(c, [
    [x - w, y],
    [x - k, y - k],
    [x, y - h],
    [x + k, y - k],
    [x + w, y],
    [x + k, y + k],
    [x, y + down],
    [x - k, y + k],
  ]);
  c.fill();
}

function ring(c, w, h, t, scale, tone, line) {
  if (t >= 1) return;
  c.globalAlpha = alpha(t) * 0.92;
  const size = (0.17 + 0.83 * (1 - (1 - t) ** 2)) * scale;
  c.strokeStyle = tone;
  c.lineWidth = line * (1.1 - t * 0.72);
  c.beginPath();
  c.ellipse(0, 0, Math.max(1, w * size), Math.max(1, h * size), 0, 0, TAU);
  c.stroke();
}
function failed(c, w, h, t, s) {
  c.globalAlpha = alpha(t);
  c.translate(0, 14 * s * t);
  c.fillStyle = '#ff836f3a';
  c.fillRect(-w * 0.43, -h * 0.4, w * 0.86, h * 0.8);
  c.beginPath();
  c.lineCap = 'round';
  const a = h * 0.27;
  segment(c, -a, -a, a, a, '#ff8e80', 4.4 * s);
  segment(c, -a, a, a, -a, '#ff8e80', 4.4 * s);
}

// Particles fan up the struck lane. The hottest few frames are confined to
// the strike line so a burst cannot hide an incoming note on the next beat.
export function impact(c, v, b, now) {
  const t = (now - b.at) / b.life;
  if (t < 0 || t >= 1) return;
  const x = laneX(v, b.lane, v.mark),
    y = v.mark;
  const w = v.laneWidth,
    h = v.thickness,
    s = v.scale;
  c.save();
  c.translate(x, y);
  if (!b.grade) {
    failed(c, w, h, t, s);
    c.restore();
    return;
  }
  const scale = b.milestone ? 1.18 : b.grade === 2 ? 1 : 0.74;
  const power = clamp(1 - t * 1.82);
  const spread = (0.61 + Math.sin(power * 2.7) * 0.76) * scale;
  if (power > 0) {
    const l = w * spread,
      z = h * spread;
    c.globalAlpha = Math.min(1, power * 1.15);
    c.drawImage(v.sprites[b.lane].light.image, -l, -z * 1.29, l * 2, z * 2.58);
    c.globalAlpha = power * 0.9;
    c.fillStyle = '#ffffed';
    glint(c, 0, 0, l * 0.84, z * 0.3, z * 0.055);
    glint(c, 0, 0, l * 0.14, z * 1.13, z * 0.119, Math.min(z * 0.58, (v.height - v.mark) * 0.48));
  }
  ring(c, w, h * 0.75, t * 1.41, scale, b.color, s * 2.9);
  ring(c, w, h * 0.81, t * 2.3, scale * 0.75, '#fff6cd', s * 1.65);
  const size = h * scale;
  const age = t + 0.041;
  const fall = 2.7 * age * age;
  const amplitude = Math.min(size, v.mark * 0.129);
  c.lineCap = 'round';
  for (const p of b.particles) {
    const xx = p.dx * age * amplitude;
    const yy = (fall - p.dy * age) * amplitude;
    if (xx < -x - 12 || xx > v.width - x + 12 || yy > v.height - y + 12) continue;
    const r = p.size * s * scale * (1 - t * 0.62);
    c.fillStyle = p.color;
    c.globalAlpha = alpha(t) * clamp(1 - yy / (v.height - y));
    if (p.kind === 0 || p.kind === 3) {
      const stretch = amplitude * 0.081 * (1 - t);
      segment(c, xx, yy, xx - p.dx * stretch, yy + (p.dy - 5.4 * age) * stretch, p.color, r * 1.15);
    } else if (p.kind === 1) {
      c.save();
      c.translate(xx, yy);
      c.rotate(p.rotation + p.turn * age);
      c.fillRect(-r * 1.15, -r * 2.15, r * 2.3, r * 4.3);
      c.restore();
    } else if (p.kind === 2) {
      const shine = r * (2.2 + 1.8 * Math.sin(age * 8 + p.rotation));
      glint(c, xx, yy, shine, shine * 1.37, r * 0.64);
    } else {
      c.beginPath();
      c.arc(xx, yy, r, 0, TAU);
      c.fill();
    }
  }
  c.restore();
}
