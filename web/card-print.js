import { ASSETS, credits, pointsOf } from '../shared/rules.js';
import { pad } from './ui.js';
import { partName } from './duet.js';
import { KEYSKIN } from './market.js';
import { background, target } from './challenge-print.js';
import { image, printAsset, printMarks, gold } from './print-art.js';
import { rounded, sealImage, words } from './press-print.js';
import { drawCode } from './qr.js';

const faint = '#babac9',
  mint = '#95efc5';
const micro = { weight: 590, track: 1.6, color: faint };
const display = { face: 'Unbounded', weight: 740, track: -1.8 };
const cr = (n) => credits(n) + ' cr';

function breakdown(c, model, y) {
  const { r, pass, points, q, sale, goal } = model;
  const labels = pass
    ? [
        ['ASK', cr(r.ask)],
        ['PASSED', cr(r.ask - goal)],
        [sale ? 'PAID' : 'OPEN', cr(goal)],
      ]
    : [
        ['ASK', cr(r.ask)],
        q.extra ? ['SOLO', cr(q.total + q.extra)] : ['SAVED', cr(q.saved)],
        [sale ? 'PAID' : points ? 'OFFER' : 'START', cr(goal)],
      ];
  labels.forEach(([name, value], i) => {
    const x = 89 + i * 172;
    words(c, name, x, y, 22, micro);
    words(c, value, x, y + 49, 36, {
      ...display,
      weight: 730,
      max: 152,
      color: i === 2 ? mint : '#fff9ef',
    });
  });
}

function part(c, r, take, backing, y) {
  const label = take ? partName(r, backing) : 'Side A';
  words(c, label, 89, y, 29, { weight: 590, max: 116 });
  for (let i = 0; i < 32; i++) {
    const grade = take ? pointsOf(take.notes[i]) : 2;
    const size = take ? [5, 14, 23][grade] : 10 + 5 * r.lanes[i];
    c.fillStyle = grade ? KEYSKIN[r.lanes[i]] : '#555265';
    rounded(c, 217 + i * 8.07, y - size, 5.7, size, 2);
  }
  words(c, take ? take.points + '/64' : '32 beats', 585, y, 27, {
    align: 'right',
    weight: 610,
    max: 95,
  });
}

function ticket(c, m, marks) {
  const { r, lead, backing, pass, target: link, q, sale, resale } = m;
  const panel = c.createLinearGradient(56, 680, 905, 1200);
  panel.addColorStop(0, '#302f40');
  panel.addColorStop(1, '#171722');
  c.fillStyle = panel;
  rounded(c, 51, 638, 978, 547, 34);
  c.lineWidth = 2;
  c.strokeStyle = '#ffffff38';
  c.stroke();
  words(c, r.title, 86, 723, 51, { ...display, max: 502, slant: -0.09, weight: 790 });
  c.drawImage(marks.market, 89, 754, 28, 28);
  words(c, ASSETS[r.asset] + '/USD    /    BTA–' + pad(r.serial) + '    /    120 BPM', 131, 778, 24, {
    ...micro,
    max: 451,
  });
  breakdown(c, m, 850);
  if (backing) part(c, r, backing, true, 961);
  part(c, r, lead, pass, backing ? 1018 : 983);
  c.fillStyle = '#ffffff24';
  c.fillRect(89, 1052, 502, 2);
  let detail = lead
    ? pass
      ? 'Add your part to Side B.'
      : 'Try the same 32 notes.'
    : 'Play to lower the price.';
  let byline = 'No wallet needed to race.';
  if (sale) {
    detail = pass
      ? 'Pass earned ' + cr(sale.reward)
      : backing
        ? 'Buyer saved ' + cr(q.extra) + ' via helper'
        : q.saved
          ? 'Buyer saved ' + cr(q.saved)
          : 'Bought at the asking price';
    byline =
      'Seller ' +
      cr(sale.price - sale.reward) +
      (sale.reward ? ' · Helper ' + cr(sale.reward) : '') +
      (resale ? ' · Resold ' + cr(resale) : '');
  } else if (backing) {
    detail = 'First part saved ' + cr(q.extra) + '.';
    byline = 'Two players · practice only';
  }
  words(c, detail, 89, 1104, 30, { max: 508, color: gold, weight: 610 });
  words(c, byline, 89, 1144, 26, { max: 508, color: faint, weight: 500 });
  drawCode(c, link.value, 636, 681, 352);
  words(c, link.online ? 'Scan to play' : 'Play from QR', 812, 1092, 34, {
    align: 'center',
    weight: 690,
  });
  words(c, link.online ? 'Free arcade challenge' : 'My takes → Open code', 812, 1133, 24, {
    align: 'center',
    color: faint,
    max: 348,
    weight: 500,
  });
}
export async function printSocial(model, { source, operator, packet }) {
  const { r, pass, points, goal, prefix, q, sale } = model;
  const [art, screen, medal, marks] = await Promise.all([
    image(source),
    printAsset('--halftone', 'halftone'),
    printAsset('--record-medal', 'rosette'),
    printMarks(r.asset),
    document.fonts.load('820 80px Unbounded'),
    document.fonts.load('550 33px Outfit'),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  const heading =
    prefix === 'Devnet'
      ? 'DEVNET  /  TEST SALE'
      : (prefix + (sale ? ' sale' : pass ? ' duet' : ' challenge')).toUpperCase();
  background(c, r, screen, heading);
  c.fillStyle = '#0c0c10';
  c.fillRect(0, 1080, 1080, 270);
  target(
    c,
    r,
    operator,
    art,
    { base: r, prices: [q.publicPrice], goal, points },
    points ? medal : null,
    pass ? goal : null,
  );
  ticket(c, model, marks);
  words(c, model.challenge, 56, 1264, 38, { ...display, slant: -0.08, max: 628 });
  words(
    c,
    model.target.online ? 'QR opens unsigned practice.' : 'Open the QR image in the arcade.',
    57,
    1310,
    27,
    { color: faint, max: 630, weight: 460 },
  );
  c.drawImage(marks.sol, 744, 1234, 39, 39);
  c.drawImage(marks.magic, 805, 1234, 39, 39);
  words(c, 'SOLANA', 1024, 1253, 23, { ...micro, align: 'right', color: '#f2f0ed' });
  words(c, 'MAGICBLOCK', 1024, 1294, 23, { ...micro, align: 'right', color: '#f2f0ed' });
  return sealImage(canvas, packet);
}
