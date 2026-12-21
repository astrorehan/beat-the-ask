import { artSource, esc, pad } from './ui.js';
import { sha256 } from '@noble/hashes/sha2';
import { to64 } from '../shared/consent.js';
import { collectEdition } from './edition.js';
import { recording } from '../audio/catalog.js';

async function readAsset(path) {
  const response = await fetch(path, { signal: AbortSignal.timeout(20000), credentials: 'omit' });
  if (!response.ok) throw Error('The player assets are unavailable. Check the store and try again.');
  return response;
}
export function base64(bytes) {
  // Keep byte groups aligned and calls below the argument limit on mobile.
  if (bytes.toBase64) return bytes.toBase64();
  const fragments = [];
  for (let i = 0; i < bytes.length; i += 24576) fragments.push(to64(bytes.subarray(i, i + 24576)));
  return fragments.join('');
}
const json = (value) =>
  JSON.stringify(value)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');

export function listeningDocument(record, edition, cover, kit, firstTake, resale) {
  if (
    kit.format !== 1 ||
    to64(sha256(kit.source)) !== kit.digest ||
    /<\/script/i.test(kit.source) ||
    /<\/style/i.test(kit.style)
  )
    throw Error('Player files are damaged.');
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
    "script-src 'sha256-" + kit.digest + "'",
    'worker-src blob:',
    'media-src blob:',
    'img-src data: blob:',
    "style-src 'unsafe-inline'",
    'font-src data:',
    "connect-src 'none'",
  ].join('; ');
  const title = esc(record.title) + ' · BTA ' + pad(record.serial);
  const bundle = { edition, firstTake, resale, cover: base64(cover), credits: kit.credits };
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="${policy}">
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <meta name="color-scheme" content="dark">
    <meta name="theme-color" content="#0a0a0c">
    <meta name="referrer" content="no-referrer">
    <title>${title} · Beat the Ask</title>
    <link rel="icon" href="data:,">
    <style id="player-style">${kit.style}</style>
  </head>
  <body>
    <main id="copy" tabindex="-1">
       <div class="boot"><strong>BEAT THE ASK</strong><span role="status">Checking the recording…</span>
       <noscript>Open this file in a browser with JavaScript to verify and play the record.</noscript></div>
    </main>
    <div id="stage" tabindex="-1" hidden></div>
    <div id="toast" aria-live="polite" role="status" hidden></div>
    <script type="application/json" id="arrangements">${json(kit.music)}</script>
    <script type="application/json" id="pressing">${json(bundle)}</script>
    <script>${kit.source}</script>
  </body>
</html>`;
}
async function playerKit(record) {
  const track = recording(record);
  const name = track?.album && track.id + '-full';
  const [kit, full] = await Promise.all([
    readAsset('/player-kit.json').then((x) => x.json()),
    name && readAsset('/music/' + name + '.mp3').then((x) => x.arrayBuffer()),
  ]);
  if (full) kit.music[name] = base64(new Uint8Array(full));
  return kit;
}

export async function portableDocument(room, record) {
  const src = artSource(record, room.state.operator);
  const [data, cover, kit] = await Promise.all([
    collectEdition(room, record),
    readAsset(src)
      .then((x) => x.arrayBuffer())
      .then((b) => new Uint8Array(b)),
    playerKit(record),
  ]);
  return listeningDocument(record, data, cover, kit);
}

export async function saleCopy({ edition, record }, downloadable) {
  const src = artSource(record, edition.source.operator);
  const cover = new Uint8Array(await (await readAsset(src)).arrayBuffer());
  if (!downloadable) return { edition, cover: base64(cover) };
  const kit = await playerKit(record);
  return listeningDocument(record, edition, cover, kit);
}

export async function sleevePacket(room, record) {
  const src = artSource(record, room.state.operator, true);
  const [edition, cover] = await Promise.all([
    collectEdition(room, record),
    readAsset(src)
      .then((x) => x.arrayBuffer())
      .then((b) => new Uint8Array(b)),
  ]);
  return { format: 'bta.png.v1', edition, cover: base64(cover) };
}
