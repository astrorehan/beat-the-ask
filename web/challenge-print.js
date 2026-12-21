import { ASSETS, credits, pointsOf, review } from '../shared/rules.js';
import { getSkin, pad } from './ui.js';
import { KEYSKIN, shapePath } from './market.js';
import { words, printBrand, rounded, cover, sealImage } from './press-print.js';
import { image, printAsset, printMarks, metal, gold, glint } from './print-art.js';
import { newChallenge } from './challenge.js';

const display = { weight: 820, face: 'Unbounded', track: -4 };
const caption = { weight: 560, color: '#e7e4df', track: 1.4 };
export function background(c, r, screen, heading) {
  // Tint only the screen's alpha, so the paper behind every dot stays dark.
  if (screen) {
    const [label, color, , tint] = getSkin(r.artwork);
    c.drawImage(screen, 152, -18, 1280, 800);
    c.globalCompositeOperation = 'source-in';
    const ink = c.createLinearGradient(260, 350, 980, 500);
    ink.addColorStop(0, color);
    ink.addColorStop(0.6, label);
    ink.addColorStop(1, tint);
    c.fillStyle = ink;
    c.fillRect(0, 0, 1080, 1080);
    // Fade the dots under the price to preserve the contrast of the digits.
    c.globalCompositeOperation = 'destination-in';
    const fade = c.createLinearGradient(340, 0, 685, 0);
    fade.addColorStop(0, '#0002');
    fade.addColorStop(1, '#000d');
    c.fillStyle = fade;
    c.fillRect(0, 0, 1080, 1080);
    c.globalCompositeOperation = 'destination-over';
  }
  c.fillStyle = '#0c0c10';
  c.fillRect(0, 0, 1080, 1080);
  c.globalCompositeOperation = 'source-over';
  printBrand(c, 0.83);
  words(c, heading, 1021, 94, 28, {
    ...caption,
    weight: 650,
    align: 'right',
    color: gold,
  });
}

export function target(c, r, operator, art, race, medal, handoff) {
  const floor = race.base.minimum;
  words(c, '16 SEC    /    32 NOTES', 58, 223, 27, caption);
  c.save();
  c.shadowColor = '#0905137a';
  c.shadowOffsetY = 8;
  c.shadowBlur = 15;
  const title = handoff ? 'Start at' : race.goal === floor ? 'Match' : 'Beat';
  words(c, title, 51, 333, handoff ? 89 : 102, { ...display, slant: -0.112, max: 460 });
  const amount = credits(handoff ?? race.goal);
  words(c, amount + ' cr', 50, 455, amount.length > 4 ? 102 : 132, {
    ...display,
    slant: -0.112,
    color: metal(c, 0, -102, 461, 109),
    max: 460,
    track: -5,
  });
  c.restore();
  words(
    c,
    handoff
      ? `Player 1 passed ${credits(r.ask - handoff)} cr.`
      : `Start at ${credits(race.prices[0])} cr.${race.goal === floor ? '' : ' Lower wins.'}`,
    58,
    545,
    36,
    { weight: 530, max: 454 },
  );
  c.save();
  c.translate(790, 381);
  c.scale(0.451, 0.451);
  c.translate(-579, -675);
  cover(c, r, operator, art);
  c.restore();
  if (medal) {
    c.save();
    c.translate(959, 202);
    c.rotate(0.16);
    c.shadowColor = '#090617b3';
    c.shadowBlur = 15;
    c.shadowOffsetY = 8;
    c.drawImage(medal, -90, -90, 180, 180);
    c.shadowColor = 'transparent';
    words(c, String(race.points), 0, 13, 47, {
      ...display,
      weight: 880,
      color: '#ffdf87',
      align: 'center',
      slant: -0.09,
      max: 94,
      track: -2,
    });
    words(c, '/ 64', 0, 36, 18, { ...display, weight: 620, align: 'center', track: 0 });
    c.restore();
  }
  glint(c, 596, 173, 22);
  glint(c, 996, 142, 17);
  glint(c, 685, 603, 13);
}

function pattern(c, r, race, marks) {
  const shade = c.createLinearGradient(52, 652, 318, 881);
  shade.addColorStop(0, '#302d3df2');
  shade.addColorStop(1, '#1a1926fc');
  c.fillStyle = shade;
  rounded(c, 55, 651, 970, 208, 26);
  c.lineWidth = 2;
  c.strokeStyle = '#ffffff32';
  c.stroke();
  words(c, r.title, 86, 715, 39, { ...display, weight: 780, max: 650, track: -1.5, slant: -0.09 });
  const best = review(race.notes).best;
  words(c, best + '× best combo', 992, 715, 32, {
    align: 'right',
    color: gold,
    weight: 640,
    max: 243,
  });
  words(
    c,
    `BTA ${pad(r.serial)}    /    ${ASSETS[r.asset]}/USD    /    120 BPM`,
    86,
    760,
    24,
    caption,
  );
  c.drawImage(marks.sol, 916, 736, 28, 28);
  c.drawImage(marks.magic, 959, 736, 28, 28);
  for (const [i, lane] of r.lanes.entries()) {
    const grade = pointsOf(race.notes[i]);
    const x = 84 + i * 28.6;
    c.save();
    c.translate(x, 788);
    c.fillStyle = KEYSKIN[lane];
    c.fill(new Path2D(shapePath[lane]));
    c.fillStyle = grade ? KEYSKIN[lane] : '#605d73';
    const h = [4, 10, 17][grade];
    rounded(c, 3, 47 - h, 18, h, 2.5);
    c.restore();
  }
}

export async function printChallenge(edition, checked, artwork, notes) {
  const { r } = checked;
  const { payload, race } = newChallenge(edition, checked, notes);
  return printCard({
    r,
    race,
    operator: edition.source.operator,
    source: 'data:image/webp;base64,' + artwork,
    packet: { format: 'bta.png.v1', edition, cover: artwork, challenge: payload },
    heading: 'OFFLINE CHALLENGE',
    instruction: 'Drop this PNG into the Beat the Ask player.',
  });
}

export async function printCard({
  r,
  race,
  operator,
  source,
  packet,
  heading,
  instruction,
  handoff,
}) {
  const [art, screen, medal, marks] = await Promise.all([
    image(source),
    printAsset('--halftone', 'halftone'),
    printAsset('--record-medal', 'rosette'),
    printMarks(r.asset),
    document.fonts.load('820 80px Unbounded'),
    document.fonts.load('550 33px Outfit'),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1080;
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  background(c, r, screen, heading);
  target(c, r, operator, art, race, medal, handoff);
  pattern(c, r, race, marks);
  c.fillStyle = metal(c, 57, 906, 63, 63);
  rounded(c, 57, 906, 63, 63, 32);
  c.fillStyle = '#111114';
  c.fill(new Path2D('M82 924 L103 937 L82 951Z'));
  words(c, instruction, 142, 949, 38, { weight: 610, max: 878 });
  words(c, 'Unsigned practice take. No credits or tokens move.', 142, 1006, 29, {
    color: '#c7c2d2',
    weight: 450,
  });
  return sealImage(canvas, packet);
}
