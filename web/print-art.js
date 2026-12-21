import { packedImage } from './packed-art.js';
import { magicIcon, marketIcon } from './marks.js';

export const image = async (source) => {
  const element = new Image();
  element.src = source;
  await element.decode();
  return element;
};

// A portable document holds all plates in the style sheet. Read only
// embedded WebPs there. Shop exports use their local full-resolution art.
export async function printAsset(name, file) {
  const offlineArcade =
    document.body.classList.contains('arcade') &&
    !document.documentElement.hasAttribute('data-hosted-player');
  if (!document.getElementById('copy') && !offlineArcade) return image('/art/' + file + '.webp');
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const url = packedImage(value);
  return url ? image(url) : null;
}

export function printScene(record) {
  const name = 'scene-' + record.artwork;
  return printAsset('--' + name, name);
}
export function fitScene(c, art, width, height, anchor = 0.5) {
  if (!art) return;
  const scale = Math.max(width / art.naturalWidth, height / art.naturalHeight);
  const w = art.naturalWidth * scale,
    h = art.naturalHeight * scale;
  c.save();
  c.beginPath();
  c.rect(0, 0, width, height);
  c.clip();
  c.drawImage(art, (width - w) * anchor, (height - h) * 0.5, w, h);
  c.restore();
}

function glyph(svg) {
  const data = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  return image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data));
}
export const printMarks = async (asset) => {
  const [sol, magic, market] = await Promise.all([
    glyph(marketIcon(2, 96)),
    glyph(magicIcon(96)),
    glyph(marketIcon(asset, 96)),
  ]);
  return { sol, magic, market };
};
export const gold = '#ffca5f';
export function metal(c, x, y, width, height) {
  const g = c.createLinearGradient(x + 0.3 * width, y, x + 0.34 * width, y + height);
  g.addColorStop(0, '#ffebb1');
  g.addColorStop(0.31, '#ffd478');
  g.addColorStop(0.71, '#ffc04a');
  g.addColorStop(1, '#eda03e');
  return g;
}

export function glint(c, x, y, size) {
  c.save();
  c.translate(x, y);
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, size * 1.17);
  glow.addColorStop(0, '#ffefab8a');
  glow.addColorStop(1, '#ffcb5600');
  c.fillStyle = glow;
  c.fillRect(-size * 1.2, -size * 1.2, size * 2.4, size * 2.4);
  c.fillStyle = '#fff5db';
  c.rotate(0.19);
  c.scale(size / 22, size / 22);
  c.fill(new Path2D('M0 -22 Q2 -3 4 -2 L22 0 Q3 2 2 4 L0 22 Q-2 3 -4 2 L-22 0 Q-3 -2 -2 -4Z'));
  c.restore();
}
