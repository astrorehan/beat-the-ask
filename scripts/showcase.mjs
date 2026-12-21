// Materialize the signed local examples, public sale and practice challenge.
// Reuse the player, poster renderer and audio engine from the store. No live wallet,
// server, external fonts, market request or transaction submission.
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { houseCatalog } from './arcade.mjs';
import { packageWeb } from './build.mjs';
import { listeningDocument } from '../web/portable-document.js';
import { openEdition } from '../web/edition.js';
import { artSource } from '../web/ui.js';
import { readMusic } from '../web/sleeve-file.js';
import { readChallenge } from '../web/challenge.js';
import { encodeStrike } from '../shared/rules.js';
import { devnetEdition, samples, daybreak, isDaybreak } from '../shared/samples.js';
import { verifyReceipt } from '../server/verify.mjs';
import { albumFor, instruments } from './music.mjs';
import { soundData } from '../audio/score.js';
import { buyerMix } from '../web/duet.js';
import { midiBytes } from '../audio/midi.js';
import { followToken } from './custody.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'showcase', 'record');
const dist = await packageWeb();
const edition = JSON.parse(await readFile(join(root, 'assets', 'afterglow.json')));
const operator = edition.source.operator;
const { r, story, signatures } = await openEdition(edition, operator);
assert.equal(story.quote.total, r.sale.price);
assert.equal(edition.source.cluster, 'local-rpc');
const entries = [];
await mkdir(out, { recursive: true });
async function save(name, data) {
  await writeFile(join(out, name), data);
  entries.push(createHash('sha256').update(data).digest('hex') + '  ' + name);
}
for (const envelope of edition.receipts) {
  const proof = verifyReceipt(envelope, operator);
  const label = { finish: '02-pass', press_archive: '01-press', buy: '03-sale' }[proof.action];
  assert.ok(label);
  await save(label + '.json', JSON.stringify(envelope, null, 2) + '\n');
}
const kit = JSON.parse(await readFile(join(dist, 'player-kit.json')));
const liveCapture = JSON.parse(await readFile(join(root, 'assets', 'daybreak.json')));
assert.ok(isDaybreak(liveCapture));
const liveCut = await openEdition(liveCapture, daybreak.operator);
assert.equal(liveCut.r.source, 2);
assert.equal(liveCut.r.asset, 2);
assert.equal(liveCut.inputs, 0);
for (const receipt of liveCapture.receipts) verifyReceipt(receipt, daybreak.operator);
const sleeve = await readFile(join(dist, artSource(liveCut.r, daybreak.operator)));
await save('Daybreak.html', listeningDocument(liveCut.r, liveCapture, sleeve, kit));
Object.assign(kit.music, albumFor(r));
const cover = await readFile(join(dist, artSource(r, operator)));
const publicProof = await readFile(join(root, 'assets', 'devnet-proof.json'));
const devnet = devnetEdition(JSON.parse(publicProof));
const checked = await openEdition(devnet, samples.devnet.operator);
assert.equal(checked.inputs, 64);
assert.equal(checked.baseCommits, 3);
assert.equal(checked.story.quote.total, 8600);
for (const receipt of devnet.receipts) verifyReceipt(receipt, samples.devnet.operator);
const publicCover = await readFile(join(dist, artSource(checked.r, samples.devnet.operator)));
const continued = await readFile(join(root, 'assets', 'devnet-ownership.json'));
const trail = JSON.parse(continued);
assert.deepEqual(trail.edition, devnet);
const { resale: devnetResale } = await followToken(trail, { operator: samples.devnet.operator });
await save('devnet-ownership.json', continued);
await save(
  'Afterglow-Devnet.html',
  listeningDocument(checked.r, devnet, publicCover, kit, undefined, trail.transfers.at(-1)),
);
await save('devnet-proof.json', publicProof);
// Preserve the independent two-browser rehearsal in the single-file
// handout. Its receipts and store key differ from both comparison takes.
const rehearsal = JSON.parse(await readFile(join(root, 'assets', 'duet-verifikasi.json')));
const example = await openEdition(rehearsal, samples.rehearsal.operator);
assert.equal(rehearsal.links.lead, samples.rehearsal.sale);
assert.equal(example.story.quote.total, 8600);
assert.equal(example.signatures, 158);
assert.equal(example.inputs, 64);
assert.equal(example.baseCommits, 3);
for (const entry of rehearsal.receipts) verifyReceipt(entry, samples.rehearsal.operator);
const art = await readFile(join(dist, artSource(example.r, samples.rehearsal.operator)));
await mkdir(join(root, 'release'), { recursive: true });
await writeFile(
  join(root, 'release', 'Beat-86.html'),
  listeningDocument(example.r, rehearsal, art, kit),
);
const firstTake = JSON.parse(await readFile(join(root, 'assets', 'late-note.json')));
const first = await openEdition(firstTake, samples.first.operator);
assert.equal(firstTake.links.lead, samples.first.sale);
assert.equal(edition.links.lead, samples.second.sale);
assert.equal(first.r.sale.price, 8625);
assert.equal(first.r.artwork, r.artwork);
assert.deepEqual(first.r.prices, r.prices);
// Reuse the artwork, engine and music. Each take has its own signed
// receipts, store key, record mint and challenge target.
const history = await readFile(join(root, 'assets', 'ownership.json'));
const { resale } = await followToken(JSON.parse(history), { operator: samples.custody.operator });
const resold = await openEdition(resale, samples.custody.operator);
assert.equal(resold.r.artwork, r.artwork);
assert.deepEqual(resold.r.prices, r.prices);
assert.equal(resold.r.trades, 2);
await save('ownership.json', history);
await save('Afterglow.html', listeningDocument(r, edition, cover, kit, firstTake, resale));
await rm(join(out, 'Afterglow-First.html'), { force: true });
const mixes = [];
for (const [title, side] of [
  ['Side-A', 'a'],
  ['Pass', 'assist'],
  ['Side-B', 'b'],
  ['Buyer', 'buyer'],
]) {
  const data =
    side === 'buyer'
      ? buyerMix(r)
      : soundData(side === 'assist' ? { ...r, assist: r.backing } : r, side);
  const name = 'Afterglow-' + title;
  mixes.push({ name, data });
  await save(name + '.mid', midiBytes(data, { title: name, mint: r.mint }));
}

// Print a signed PNG from the original Canvas 2D exporter. All requests
// below use Playwright's in-process local files. No TCP listener is needed.
const synth = await build({
  entryPoints: [join(root, 'audio/processor.js')],
  bundle: true,
  write: false,
  format: 'iife',
  minify: true,
  target: 'es2022',
});
const print = await build({
  define: {
    ...instruments(),
    __ARCADE_CUTS__: JSON.stringify(houseCatalog().map((r) => r.cut)),
    __MIX_SOURCE__: JSON.stringify(synth.outputFiles[0].text),
  },
  stdin: {
    contents: `import {printSleeve} from './web/press-print.js';
      import {recordCard} from './web/social.js';
      import {printSocial} from './web/card-print.js';
      import {readQrImage} from './web/read-qr.js';
      import {printChallenge} from './web/challenge-print.js';
      import {openEdition} from './web/edition.js';
      import {base64} from './web/portable-document.js';
      import {RecordBuffer} from './audio/playback.js';
      import {waveBytes} from './audio/wav.js';
      const records=new RecordBuffer();
      window.printMusic=async data=>base64(waveBytes(await records.get(data)));
      window.printPractice=async({edition,cover,notes})=>{
        const checked=await openEdition(edition);
        const file=await printChallenge(edition,checked,cover,notes);
        return base64(new Uint8Array(await file.arrayBuffer()));
      };
      window.printTicket=async({edition,cover})=>{
        const checked=await openEdition(edition);
        const {model,art}=recordCard(checked,edition,cover);
        const file=await printSocial(model,art);
        if (model.target.online || (await readQrImage(file))!==model.target.code)
          throw Error('The demo card must carry exactly the offline duet code.');
        return base64(new Uint8Array(await file.arrayBuffer()));
      };
      window.printRecord=async({edition,r})=>{
        const view={state:edition.source,receipt:id=>edition.receipts.find(row=>row.signature===id)};
        const file=await printSleeve(view,{...r,proof:edition.links});
        return base64(new Uint8Array(await file.arrayBuffer()));
      };`,
    resolveDir: root,
  },
  write: false,
  bundle: true,
  format: 'iife',
  target: 'es2022',
});
const launch = { headless: true };
if (process.env.VERCEL === '1') {
  const { default: bundled } = await import('@sparticuz/chromium');
  launch.args = bundled.args;
  launch.executablePath = await bundled.executablePath();
}
const browser = await chromium.launch(launch);
try {
  const page = await browser.newPage();
  const origin = 'http://record.invalid';
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/music/afterglow.mp3')
      return route.fulfill({
        contentType: 'audio/mpeg',
        body: await readFile(join(dist, url.pathname)),
      });
    const path = url.pathname;
    if (path === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><link rel="stylesheet" href="/style.css"><body></body>',
      });
    if (/^\/(style\.css|(art|fonts)\/[a-z0-9-]+\.(woff2|webp))$/.test(path)) {
      const type = { '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' }[
        extname(path)
      ];
      return route.fulfill({ contentType: type, body: await readFile(join(dist, path)) });
    }
    return route.abort();
  });
  await page.goto(origin);
  await page.addScriptTag({ content: print.outputFiles[0].text });
  // The demo's four files are printed from the exact same worker, backing
  // recording and guest instruments that a visitor hears in the browser.
  for (const { name, data } of mixes) {
    const bytes = await page.evaluate((score) => window.printMusic(score), data);
    await save(name + '.wav', Buffer.from(bytes, 'base64'));
  }
  const png = Buffer.from(
    await page.evaluate((data) => window.printRecord(data), { edition, r }),
    'base64',
  );
  const packet = readMusic(png);
  const embedded = await openEdition(packet.edition, operator);
  assert.equal(embedded.signatures, signatures);
  assert.deepEqual(embedded.r, r);
  await save('Afterglow.png', png);
  // This separate, unsigned training target deliberately skips every
  // fourth note. Neither the original buyer nor the sale is changed.
  const notes = Array.from({ length: 32 }, (_, i) =>
    encodeStrike([6, -22, 36, 0][i % 4], i % 4 !== 3),
  );
  const practice = Buffer.from(
    await page.evaluate((data) => window.printPractice(data), {
      edition,
      cover: packet.cover,
      notes,
    }),
    'base64',
  );
  const reply = readMusic(practice);
  const checked = await openEdition(reply.edition, operator);
  const target = readChallenge(reply.edition, checked, reply.challenge);
  assert.deepEqual(reply.edition, packet.edition);
  assert.equal(target.points, 48);
  assert.equal(target.goal, 7500);
  assert.equal(checked.story.quote.total, 8600);
  await save('Afterglow-Challenge.png', practice);
  const ticket = Buffer.from(
    await page.evaluate((data) => window.printTicket(data), {
      edition: devnetResale,
      cover: publicCover.toString('base64'),
    }),
    'base64',
  );
  const social = readMusic(ticket);
  assert.deepEqual(social.edition, devnetResale);
  const playable = await openEdition(social.edition, samples.devnet.operator);
  assert.equal(playable.story.quote.total, 8600);
  assert.equal(playable.r.sale.price, 12000);
  await save('Afterglow-Devnet-Card.png', ticket);
} finally {
  await browser.close();
}
await writeFile(join(out, 'SHA256SUMS'), entries.sort().join('\n') + '\n');
console.log(
  'Comparison and devnet players · ' +
    (signatures + first.signatures + checked.signatures) +
    ' signature checks. Including the separate transfer, live pressing and rehearsal, wrote ' +
    entries.length +
    ' files in ' +
    out +
    '.',
);
console.log('Local validator operator  ' + operator);
