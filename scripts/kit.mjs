// Build the bilingual, offline listening room from both signed local sales.
import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { instruments } from './music.mjs';
import { compareTakes, recordings } from './compare.mjs';
import { notices, embeddedStyle } from './portable-kit.mjs';
import { arcadeDocument } from './arcade.mjs';
import { salesSummary } from '../web/comparison.js';
import { saleAudit } from '../web/sale-audit.js';
import { devnetEdition, daybreak, isDaybreak, samples } from '../shared/samples.js';
import { openEdition } from '../web/edition.js';
import { icon, marketIcon, magicIcon, esc, skin } from '../web/ui.js';
import { plinth } from '../web/store.js';
import { shape, marketPlot, precise } from '../web/market.js';
import { followToken } from './custody.mjs';
import { screens } from '../showroom/screens.js';

const project = fileURLToPath(new URL('../', import.meta.url));
const dir = join(project, 'showcase');
const read = (...path) => readFile(join(project, ...path), 'utf8');
const dataURI = async (type, ...path) =>
  'data:' + type + ';base64,' + (await readFile(join(project, ...path))).toString('base64');
const editions = recordings();
const pair = await compareTakes(editions);
const { first, second, change } = pair;
assert.equal(change.role, 'finish');
assert.equal(change.first.beat, 16);
assert.equal(change.first.lane, 'K');
assert.equal(change.second.lane, 'K');
assert.equal(first.story.sale.score, second.story.sale.score);
assert.equal(first.story.quote.total - second.story.quote.total, 25);
assert.equal(second.story.quote.total, 8600);
const publicTake = devnetEdition(JSON.parse(await read('assets', 'devnet-proof.json')));
const publicSale = await openEdition(publicTake);
assert.equal(publicSale.inputs, 64);
assert.equal(publicSale.story.quote.extra, 1000);
assert.equal(publicSale.story.quote.total, 8600);
const live = JSON.parse(await read('assets', 'daybreak.json'));
assert.ok(isDaybreak(live));
const { r: fresh } = await openEdition(live, daybreak.operator);
const low = Math.min(...fresh.prices),
  high = Math.max(...fresh.prices);
assert.ok(fresh.asset === 2 && fresh.source === 2 && high - low < 1_000_000);
const stamp = new Date(fresh.firstMs).toISOString();
const { report: custody } = await followToken(
  JSON.parse(await read('assets', 'devnet-ownership.json')),
  {
    operator: samples.devnet.operator,
  },
);
// All headline timings refer to this one public sale. The two comparison
// takes below use local validators and must not enter the devnet sample.
const { slowest, seller, helper, feesLamports, timings, confirmedWithinBeat } = saleAudit(
  publicSale,
  publicTake.links,
);
const { beat, lane, offset, points, rpcMs } = slowest;
assert.equal(slowest.turn, 'pass');
assert.equal(custody.mint, publicSale.r.mint);
assert.equal(feesLamports, 0);
const tap = { beat, lane, offset, points, rpcMs, seller, helper };
const rollup = { timings, confirmedWithinBeat, feesLamports };
const data = { ...salesSummary(pair), editions, publicTake, custody, tap, rollup };
await mkdir(join(dir, 'fonts'), { recursive: true });
const web = join(project, 'web');
const components = await Promise.all(
  ['record-art', 'turntable', 'switches', 'halftone'].map((file) => read('web', file + '.css')),
);
let css = embeddedStyle(web, components.join('\n')) + '\n' + (await read('showroom', 'site.css'));
css += '\n' + (await read('showroom', 'beat.css'));
css += '\n' + (await read('showroom', 'duet.css'));
css += '\n' + (await read('showroom', 'ownership.css'));
css = css.replace('__GEIST__', await dataURI('font/woff2', 'web', 'fonts', 'geist.woff2'));
css = css.replace('__KEYCAPS__', await dataURI('image/webp', 'web', 'art', 'pads-wide.webp'));
css = css.replace('__UNBOUNDED__', await dataURI('font/woff2', 'web', 'fonts', 'unbounded.woff2'));
for (const face of ['outfit', 'unbounded']) {
  await copyFile(
    join(project, 'web', 'fonts', face + '-OFL.txt'),
    join(dir, 'fonts', face + '-OFL.txt'),
  );
}
await writeFile(join(dir, 'notices.txt'), notices(project));
const renderer = await build({
  entryPoints: [join(project, 'audio/processor.js')],
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
  format: 'iife',
});
const code = await build({
  define: { ...instruments(), __MIX_SOURCE__: JSON.stringify(renderer.outputFiles[0].text) },
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
  legalComments: 'none',
  entryPoints: [join(project, 'showroom', 'player.js')],
  charset: 'utf8',
  format: 'iife',
});
const js = code.outputFiles[0].text.trim();
assert.ok(!js.toLowerCase().includes('</script'));
const digest = createHash('sha256').update(js).digest('base64');
// Keep this document interactive before the viewer opens a 1440px still.
// The ZIP and optional read-only mount share the same relative URLs.
await mkdir(join(dir, 'gallery'), { recursive: true });
const stills = await Promise.all(
  screens.map(async ({ name, en, id }, index) => {
    const src = await dataURI('image/webp', 'design', 'shots', name + '-preview.webp');
    const file = 'gallery/' + name + '.webp';
    await copyFile(join(project, 'design', 'shots', name + '.webp'), join(dir, file));
    return `<button type="button" class="still" data-view="${index}" aria-haspopup="dialog">
   <span><img alt="" draggable="false" width="480" height="300" src="${src}" data-full="${file}">${icon('expand', 17)}</span>
   <b data-i="${esc(id[0])}">${esc(en[0])}</b>
 </button>`;
  }),
);
const art = await dataURI('image/webp', 'web', 'art', 'sleeve-0-sm.webp');
const html = (await read('showroom', 'index.html'))
  .replace(/<style>\s*\/\*__STYLE__\*\/\s*<\/style>/, () => '<style>' + css + '</style>')
  .replace(/<script>\s*\/\*__SCRIPT__\*\/\s*<\/script>/, () => '<script>' + js + '</script>')
  .replace('__MEDALLION__', await dataURI('image/webp', 'web', 'art', 'credit-silver.webp'))
  .replaceAll('__ICON__', await dataURI('image/svg+xml', 'web', 'favicon.svg'))
  .replace('__SKIN__', skin(second.r.artwork))
  .replace('__DECK__', () => plinth({ ...second.r, inlineArt: art }, second.operator, true))
  .replaceAll('__ART__', art)
  .replaceAll('__PLAY__', icon('play', 20))
  .replace('__LISTEN_AGAIN__', icon('headphones', 18))
  .replace('__PLAYERS__', icon('meter', 15))
  .replace('__VAULT__', icon('bank', 25))
  .replace('__LISTEN__', icon('headphones', 18))
  .replace('__SOUND__', icon('volume', 19))
  .replace('__GUEST1__', await dataURI('image/webp', 'web', 'art', 'guest-1.webp'))
  .replace('__GUEST2__', await dataURI('image/webp', 'web', 'art', 'guest-2.webp'))
  .replace('__COIN__', await dataURI('image/webp', 'web', 'art', 'credit-still.webp'))
  .replace('__STILLS__', () => stills.join(''))
  .replace('__FRESH_CHART__', () => marketPlot(fresh.prices, fresh.lanes))
  .replace('__FRESH_PRICE__', () => precise(low) + ' – ' + precise(high))
  .replace('__FRESH_TIME__', () => stamp.slice(0, 10) + ' · ' + stamp.slice(11, 19) + ' UTC')
  .replaceAll('__SOL__', () => marketIcon(2, 20))
  .replaceAll('__MAGIC__', () => magicIcon(23))
  .replace(/__KEY([0-3])__/g, (_, n) => shape(Number(n), 15))
  .replaceAll('__CLOSE__', icon('x', 20))
  .replace('__EXPAND__', icon('expand', 17))
  .replace('__LEFT__', icon('left', 21))
  .replace('__RIGHT__', icon('right', 21))
  .replace('__SAMPLES__', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
  .replace(
    '__BAND__',
    (await readFile(join(project, 'audio', 'records', 'afterglow.mp3'))).toString('base64'),
  )
  .replace('__SCRIPT_DIGEST__', digest);
assert.deepEqual(html.match(/__[A-Z0-9_]+__/g) ?? [], [], 'Unresolved template markers');
assert.ok(html.includes('<script>' + js + '</script>'));
await writeFile(join(dir, 'index.html'), html);
await writeFile(join(dir, 'Arcade.html'), await arcadeDocument());
console.log(
  'Offline index complete. Comparison and devnet duet · ' +
    (first.signatures + second.signatures + publicSale.signatures) +
    ' signature checks. Also verified the same-mint devnet transfer and resale.',
);
