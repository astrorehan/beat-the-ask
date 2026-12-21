// One practice catalog. The offline file carries all eight arrangements.
// The hosted edition loads each selected recording from the same origin.
// Neither edition reads shop state, creates a guest or submits an action.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { embeddedRecordings, instruments } from './music.mjs';
import { STOCK } from '../shared/stock.js';
import ARCHIVES from '../assets/recordings.json' with { type: 'json' };
import { chart } from '../shared/rules.js';
import { samples } from '../shared/samples.js';
import { openEdition } from '../web/edition.js';
import { cutDigest } from '../web/catalog-cut.js';
import { embeddedStyle, notices } from './portable-kit.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const web = join(root, 'web');
const dataURI = async (file, type = 'image/webp') =>
  'data:' + type + ';base64,' + (await readFile(join(web, file))).toString('base64');

function record([title, artwork, mix, ask, minimum, index], i) {
  const { prices, asset, firstMs } = ARCHIVES[index];
  const entry = {
    serial: i + 1,
    title,
    artwork,
    mix,
    prices,
    firstMs,
    asset,
    lanes: chart(prices),
    ask: ask * 100,
    minimum: minimum * 100,
    source: 1,
  };
  return { ...entry, cut: cutDigest(entry) };
}

export const houseCatalog = () => STOCK.map(record);

// Extract only the first player's notes. Opening this practice route never
// requires a store, wallet or verification of a live network response.
async function starterPart(cut) {
  const data = JSON.parse(await readFile(join(root, 'assets', 'afterglow.json')));
  const { story, r } = await openEdition(data, samples.second.operator);
  assert.equal(data.links.lead, samples.second.sale);
  assert.ok(story.first);
  assert.equal(cutDigest({ ...r, ask: story.ask, minimum: story.minimum }), cut);
  return story.assist;
}

export async function arcadeBundle({ hosted = false } = {}) {
  const opts = {
    bundle: true,
    write: false,
    minify: true,
    charset: 'utf8',
    legalComments: 'none',
    target: 'es2022',
  };
  const bundle = async (input, options = {}) =>
    (await build({ ...opts, entryPoints: [join(root, input)], ...options })).outputFiles[0].text;
  const worker = await bundle('audio/processor.js', { format: 'iife' });
  const catalog = houseCatalog();
  const [code, css, records, mark, starter] = await Promise.all([
    bundle('web/arcade.js', {
      format: 'iife',
      define: { ...instruments(), __MIX_SOURCE__: JSON.stringify(worker) },
    }),
    bundle('web/arcade.css', { external: ['/art/*', '/fonts/*'] }).then((text) =>
      hosted ? text : embeddedStyle(web, text),
    ),
    hosted
      ? catalog
      : Promise.all(
          catalog.map(async (entry) => ({
            ...entry,
            guestArt: await dataURI('art/sleeve-' + entry.artwork + '-plain-sm.webp'),
            inlineArt: await dataURI('art/sleeve-' + entry.artwork + '-sm.webp'),
          })),
        ),
    dataURI('favicon.svg', 'image/svg+xml'),
    starterPart(catalog[0].cut),
  ]);
  assert.doesNotMatch(code, /<\/script/i);
  assert.doesNotMatch(css, /<\/style/i);
  const hash = createHash('sha256').update(code).digest('base64');
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
    hosted ? "script-src 'self'" : "script-src 'sha256-" + hash + "'",
    hosted ? "style-src 'self' 'unsafe-inline'" : "style-src 'unsafe-inline'",
    'worker-src blob:',
    hosted ? "img-src 'self' data: blob:" : 'img-src data: blob:',
    hosted ? "font-src 'self'" : 'font-src data:',
    'media-src blob:',
    "connect-src 'none'",
  ].join('; ');
  const data = JSON.stringify({ records, starter, credits: notices(root) }).replaceAll(
    '<',
    '\\u003c',
  );
  const style = hosted
    ? '<link rel="stylesheet" href="/arcade.css">'
    : `<style id="player-style">${css}</style>`;
  const script = hosted
    ? `<script src="/arcade.js" integrity="sha256-${hash}" defer></script>`
    : `<script>${code}</script>`;
  const music = hosted
    ? ''
    : `<script type="application/json" id="arrangements">${JSON.stringify(embeddedRecordings({ albums: true }))}</script>`;
  const html = `<!doctype html>
<html lang="en"${hosted ? ' data-shop data-hosted-player' : ''}>
 <head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${policy}">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#0a0a0c">
  <meta name="color-scheme" content="dark">
  <meta name="referrer" content="no-referrer">
  <link rel="icon" href="${mark}">
  <title>Beat the Ask · ${hosted ? 'Practice' : 'Offline'} arcade</title>
  ${style}
 </head>
 <body class="arcade">
  <div id="shop">
   <a class="skip-link" href="#main">Skip to records</a>
   <header id="top"></header>
   <main id="main" tabindex="-1"></main>
   <footer id="footer"></footer>
  </div>
  <aside id="player" aria-label="Now playing" hidden></aside>
  <div id="stage" tabindex="-1" hidden></div>
  <input id="open-take" hidden type="file" accept="image/png,.png" aria-label="Open arcade PNG">
  <dialog id="modal" aria-labelledby="dialog-title"></dialog>
  <div id="toast" role="status" hidden></div>
  <noscript>Open the arcade in a browser with JavaScript to play.</noscript>
  ${music}
  <script id="crate" type="application/json">${data}</script>
  ${script}
 </body>
</html>`;
  return { html, code, css };
}

export async function arcadeDocument() {
  return (await arcadeBundle()).html;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = resolve(process.argv[2] || join(root, 'release/Beat-the-Ask-Arcade.html'));
  const html = await arcadeDocument();
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
  console.log(
    'Offline arcade · ' + STOCK.length + ' records · ' + Buffer.byteLength(html) + ' bytes',
  );
}
