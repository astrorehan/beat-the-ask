import { soundStyle } from '../audio/catalog.js';
import { ASSETS, pointsOf } from '../shared/rules.js';
import { artSource, isStock, getSkin, clip, pad } from './ui.js';
import { trace, shapePath, KEYSKIN } from './market.js';
import { sleevePacket } from './portable-document.js';
import { insertMusic } from './sleeve-file.js';
import { decodeArt } from './packed-art.js';

import { image, printScene, fitScene, printMarks, gold, metal, glint } from './print-art.js';
export { image } from './print-art.js';

const paper = '#fff9eb';
export const rounded = (c, x, y, w, h, r) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
export function words(c, copy, x, y, size, opts = {}) {
  const {
    weight = 570,
    face = 'Outfit',
    color = paper,
    align = 'left',
    track = 0,
    slant = 0,
    max = 1400,
  } = opts;
  c.save();
  c.font = weight + ' ' + size + 'px ' + face;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  c.fillStyle = color;
  c.letterSpacing = track + 'px';
  c.translate(x, y);
  if (slant) c.transform(1, 0, slant, 1, 0, 0);
  c.fillText(copy, 0, 0, max);
  c.restore();
}
export function disk(c, x, y, r, ink = gold) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = ink;
  c.fill();
}
export function mark(c, x, y, r) {
  c.save();
  disk(c, x, y + 3, r, '#9c541c');
  disk(c, x, y, r, metal(c, x - r, y - r, 2 * r, 2 * r));
  c.lineWidth = 1.8;
  c.strokeStyle = '#ffeaa7';
  c.stroke();
  c.translate(x, y);
  c.rotate(-0.401);
  c.strokeStyle = '#131316';
  c.lineWidth = 0.17 * r;
  c.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const h = r * (0.56 - Math.abs(i) * 0.195);
    c.beginPath();
    c.moveTo(i * r * 0.28, -h);
    c.lineTo(i * r * 0.28, h);
    c.stroke();
  }
  c.restore();
}
function grooves(c, r, img) {
  const [label] = getSkin(r.artwork);
  c.save();
  c.translate(1106, 674);
  c.rotate(0.18);
  c.shadowColor = '#000c';
  c.shadowBlur = 34;
  c.shadowOffsetY = 18;
  c.drawImage(img, -458, -458, 916, 916);
  c.shadowColor = 'transparent';
  spindle(c, r, label, r.lead.points || r.assist.points ? 'B' : 'A');
  c.restore();
}
export function spindle(c, r, label, side) {
  c.save();
  disk(c, 0, 0, 151, label);
  c.lineWidth = 2;
  c.strokeStyle = '#181716';
  for (const radius of [143, 102, 62]) {
    c.beginPath();
    c.arc(0, 0, radius, 0, 2 * Math.PI);
    c.stroke();
  }
  const text = `BEAT THE ASK · 120 BPM · STEREO · BTA ${pad(r.serial)} · ${ASSETS[r.asset]}/USD · `;
  for (let i = 0; i < text.length; i++) {
    c.save();
    c.rotate((i / text.length) * Math.PI * 2);
    words(c, text[i], 0, -116, 18, { weight: 800, color: '#1a1511', align: 'center' });
    c.restore();
  }
  words(c, side, 0, -30, 63, { weight: 900, face: 'Unbounded', align: 'center', color: '#181716' });
  words(c, pad(r.serial), 0, 65, 27, {
    weight: 760,
    face: 'Unbounded',
    align: 'center',
    color: '#181716',
  });
  disk(c, 0, 0, 13, '#110d0d');
  c.restore();
}
export function cover(c, r, operator, img) {
  c.save();
  c.translate(579, 675);
  c.rotate(-0.075);
  c.translate(-475, -475);
  c.shadowColor = '#000b';
  c.shadowBlur = 30;
  c.shadowOffsetX = 23;
  c.shadowOffsetY = 19;
  c.fillStyle = '#120d0b';
  c.fillRect(-5, 6, 956, 954);
  c.shadowColor = 'transparent';
  c.drawImage(img, 0, 0, 950, 950);
  if (!isStock(r, operator)) {
    const shade = c.createLinearGradient(0, 423, 0, 950);
    shade.addColorStop(0, '#100b1100');
    shade.addColorStop(0.4, '#100b11aa');
    shade.addColorStop(1, '#100b11eb');
    c.fillStyle = shade;
    c.fillRect(0, 423, 950, 527);
    const title = r.title.toUpperCase();
    const label = title.length <= 13 ? [title] : [title.slice(0, 13), title.slice(13)];
    if (label.length === 2) {
      const space = title.indexOf(' ', Math.max(5, title.length - 14));
      if (space > 4 && space <= 15) {
        label[0] = title.slice(0, space);
        label[1] = title.slice(space + 1);
      }
    }
    const size = Math.min(118, Math.max(65, 1020 / Math.max(...label.map((item) => item.length))));
    for (const [i, word] of label.reverse().entries())
      words(c, word, 54, 844 - i * size * 1.11, size, {
        face: 'Unbounded',
        weight: 870,
        color: '#fff2c4',
        track: -0.045 * size,
        slant: -0.12,
        max: 830,
      });
    words(c, `BEAT THE ASK    /    ${ASSETS[r.asset]}    /    BTA ${pad(r.serial)}`, 58, 901, 24, {
      face: 'Unbounded',
      color: '#fff2c4',
      track: 2.1,
      weight: 650,
    });
  }
  c.strokeStyle = '#fff8';
  c.lineWidth = 2;
  c.strokeRect(0, 0, 950, 950);
  const gloss = c.createLinearGradient(110, 0, 946, 514);
  for (const [position, shine] of [
    [0, '#fffbfb00'],
    [0.25, '#ffded513'],
    [0.38, '#fff9ee28'],
    [0.42, '#fff7eb06'],
    [0.5, '#fff1d411'],
    [0.7, '#fff0df00'],
  ])
    gloss.addColorStop(position, shine);
  c.fillStyle = gloss;
  c.fillRect(0, 0, 950, 950);
  const fold = c.createLinearGradient(0, 0, 31, 0);
  fold.addColorStop(0, '#ffeeca46');
  fold.addColorStop(0.16, '#17101738');
  fold.addColorStop(0.34, '#ffeeca2d');
  fold.addColorStop(1, '#17101700');
  c.fillStyle = fold;
  c.fillRect(0, 0, 31, 950);
  c.restore();
}
export function ground(c, r, texture, scene = null) {
  const [, tone, shadow] = getSkin(r.artwork);
  c.fillStyle = '#11101c';
  c.fillRect(0, 0, 1440, 1800);
  const glow = c.createRadialGradient(599, 594, 55, 599, 594, 1088);
  glow.addColorStop(0, tone);
  glow.addColorStop(0.37, tone);
  glow.addColorStop(0.8, shadow + 'aa');
  glow.addColorStop(1, '#11111100');
  c.fillStyle = glow;
  c.fillRect(0, 0, 1440, 1800);
  if (scene) {
    fitScene(c, scene, 1440, 1438, 0.4);
    const shade = c.createLinearGradient(0, 0, 0, 1450);
    shade.addColorStop(0, '#0e0c19dd');
    shade.addColorStop(0.19, '#140d19aa');
    shade.addColorStop(0.49, '#0d0b1600');
    shade.addColorStop(0.69, '#120d1b44');
    shade.addColorStop(0.99, '#110f1c');
    c.fillStyle = shade;
    c.fillRect(0, 0, 1440, 1800);
  }
  c.save();
  c.beginPath();
  c.rect(0, 0, 1440, 1218);
  c.clip();
  c.strokeStyle = '#ffffff12';
  c.lineWidth = 1.35;
  for (let i = 510; i < 1250; i += 35) {
    c.beginPath();
    c.arc(560, 650, i, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  c.globalAlpha = 0.14;
  c.globalCompositeOperation = 'overlay';
  c.fillStyle = c.createPattern(texture, 'repeat');
  c.fillRect(0, 0, 1440, 1800);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
}

export function printBrand(c, scale = 1) {
  c.save();
  c.scale(scale, scale);
  mark(c, 115, 99, 43);
  const options = { weight: 900, face: 'Unbounded', slant: -0.16, track: -2 };
  c.font = '900 43px Unbounded';
  c.letterSpacing = '-2px';
  const split = 178 + c.measureText('BEAT THE').width + 13;
  words(c, 'BEAT THE', 178, 116, 43, options);
  words(c, 'ASK', split, 116, 43, { ...options, color: gold });
  c.restore();
}
function mast(c, r) {
  printBrand(c);
  const end = 'BTA–' + pad(r.serial);
  words(c, end, 1368, 113, 34, { weight: 650, face: 'Unbounded', align: 'right', track: 1 });
  c.strokeStyle = '#ffffff54';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(1083, 78);
  c.lineTo(1083, 119);
  c.stroke();
  words(c, 'PLAYABLE PNG', 1038, 111, 31, { weight: 630, color: gold, align: 'right', track: 2 });
}
function strip(c, r, y, take, label) {
  const x = 313,
    step = 32.2;
  words(c, label, 104, y + 10, 28, { weight: 580, color: paper, max: 193 });
  for (let i = 0; i < 32; i++) {
    const lane = r.lanes[i],
      key = KEYSKIN[lane];
    if (take) {
      const grade = pointsOf(take.notes[i]);
      c.fillStyle = grade ? key : '#524f61';
      const h = [9, 21, 35][grade];
      rounded(c, x + step * i, y - h / 2, 22, h, 4);
    } else {
      c.save();
      c.translate(x + step * i - 1, y - 12);
      c.fillStyle = key;
      c.fill(new Path2D(shapePath[lane]));
      c.restore();
    }
  }
}

function notes(c, r, marks) {
  const parts = r.lead.points
    ? [[r.lead, 'LEAD'], ...(r.backing.points ? [[r.backing, 'REPLY']] : [])]
    : r.assist.points
      ? [[r.assist, 'ASSIST']]
      : [];
  const [, tone, , tint] = getSkin(r.artwork);
  const panel = c.createLinearGradient(70, 1224, 284, 1638);
  panel.addColorStop(0, '#302d3cf7');
  panel.addColorStop(1, '#191825f7');
  c.fillStyle = panel;
  rounded(c, 65, 1224, 1310, 414, 32);
  c.lineWidth = 2;
  c.strokeStyle = '#ffffff36';
  c.stroke();
  const title = r.title;
  words(c, title, 103, 1316, 59, {
    face: 'Unbounded',
    weight: 790,
    track: -2.5,
    max: 863,
    slant: -0.08,
  });
  const label =
    parts.length === 2 ? 'DUET' : parts.length ? (r.lead.points ? 'SOLO' : 'ASSIST') : 'SIDE A';
  c.fillStyle = tone;
  rounded(c, 1074, 1265, 254, 67, 34);
  words(c, label + '   ·   0:16', 1200, 1309, 29, {
    color: tint,
    align: 'center',
    weight: 670,
    track: 0.7,
  });
  c.drawImage(marks.market, 106, 1344, 31, 31);
  words(
    c,
    `${ASSETS[r.asset]}/USD     /     ${soundStyle(r)}     /     120 BPM     /     ${new Date(r.firstMs).toISOString().slice(0, 19).replace('T', ' ')} UTC`,
    148,
    1371,
    29,
    { color: '#ddd8e7', weight: 460, track: 0.48, max: 1175 },
  );
  const y = parts.length === 2 ? 1448 : parts.length === 1 ? 1480 : 1540;
  if (parts.length < 2) {
    const h = parts.length ? 39 : 96;
    const plot = trace(r.prices, { width: 1025, height: h, margin: 0 });
    c.beginPath();
    for (let i = 0; i < 32; i++) {
      const [x1, y1] = plot[i];
      if (i === 0) c.moveTo(323 + x1, 1408 + y1);
      else c.lineTo(323 + x1, 1408 + y1);
    }
    c.strokeStyle = tint;
    c.lineWidth = 3;
    c.lineJoin = 'round';
    c.stroke();
    words(c, 'PRICES', 104, 1419 + h / 2, 28, { weight: 580 });
  }
  strip(c, r, y, null, 'MARKET');
  for (let i = 0; i < parts.length; i++) {
    const [take, role] = parts[i];
    strip(
      c,
      r,
      y + (i + 1) * (parts.length === 2 ? 66 : 79),
      take,
      role + '   ' + take.points + '/64',
    );
  }
}
function tail(c, r, marks) {
  const [, , , tint] = getSkin(r.artwork);
  disk(c, 100, 1716, 38, metal(c, 62, 1678, 76, 76));
  c.fillStyle = '#141713';
  c.beginPath();
  c.moveTo(91, 1700);
  c.lineTo(116, 1716);
  c.lineTo(91, 1732);
  c.closePath();
  c.fill();
  words(c, 'Drop this PNG into Beat the Ask to play', 167, 1712, 33, { track: -0.2, weight: 600 });
  words(c, 'Listening copy   /   Signed local receipts inside', 167, 1753, 26, {
    weight: 460,
    color: '#bdb9c9',
  });
  words(c, clip(r.mint, 7), 1368, 1714, 30, { weight: 550, color: tint, align: 'right' });
  c.drawImage(marks.sol, 953, 1732, 29, 29);
  c.drawImage(marks.magic, 1118, 1732, 29, 29);
  words(c, 'SOLANA', 995, 1756, 24, {
    weight: 560,
    color: '#ded9e8',
    track: 1.6,
  });
  words(c, 'MAGICBLOCK', 1161, 1756, 24, {
    weight: 560,
    color: '#ded9e8',
    track: 1.6,
  });
}
export async function printSleeve(room, r) {
  const stock = room.state.operator;
  const [art, disc, texture, packet, scene, marks] = await Promise.all([
    image(artSource(r, stock)),
    image('/art/vinyl.webp'),
    image('/art/grain.webp'),
    sleevePacket(room, r),
    printScene(r),
    printMarks(r.asset),
    document.fonts.load('800 42px Unbounded'),
    document.fonts.load('530 33px Outfit'),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 1800;
  const c = canvas.getContext('2d', { alpha: false });
  c.imageSmoothingQuality = 'high';
  ground(c, r, texture, scene);
  mast(c, r);
  grooves(c, r, disc);
  cover(c, r, stock, art);
  glint(c, 1052, 632, 28);
  glint(c, 101, 986, 19);
  glint(c, 1290, 284, 25);
  notes(c, r, marks);
  tail(c, r, marks);
  return sealImage(canvas, packet);
}

// A busy browser may defer the asynchronous canvas encoder until idle.
// Keep the normal path off the main thread, but finish an explicit Save
// even when the music or the parent store is continuously repainting.
async function encodePng(canvas) {
  const file = await new Promise((resolve, reject) => {
    const fallback = setTimeout(() => resolve(null), 1000);
    try {
      canvas.toBlob((blob) => {
        clearTimeout(fallback);
        resolve(blob);
      }, 'image/png');
    } catch (error) {
      clearTimeout(fallback);
      reject(error);
    }
  });
  if (file) return new Uint8Array(await file.arrayBuffer());
  const image = canvas.toDataURL('image/png');
  const header = 'data:image/png;base64,';
  if (!image.startsWith(header)) throw Error('This browser cannot export the picture.');
  return decodeArt(image.slice(header.length));
}

export async function sealImage(canvas, packet) {
  const complete = insertMusic(await encodePng(canvas), packet);
  return new Blob([complete], { type: 'image/png' });
}
