import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { embeddedRecordings } from './music.mjs';

// Kept separate from the store bundle. The kit is requested only when a
// listener chooses a downloadable HTML record. It has no RPC or wallet code.
export function notices(project) {
  const files = [
    ['Music and instrument credits', 'audio/CREDITS.txt'],
    ['Geist', 'web/fonts/geist-OFL.txt'],
    ['Outfit', 'web/fonts/outfit-OFL.txt'],
    ['Unbounded', 'web/fonts/unbounded-OFL.txt'],
    ['@noble/curves', 'node_modules/@noble/curves/LICENSE'],
    ['@noble/hashes', 'node_modules/@noble/hashes/LICENSE'],
    ['Solana Kit · transaction codecs and dependencies', 'node_modules/@solana/transactions/LICENSE'],
    ['QR Code Generator for JavaScript', 'web/QR-LICENSE.txt'],
    ['jsQR · arcade image reader', 'node_modules/jsqr/LICENSE'],
    ['bs58', 'node_modules/bs58/LICENSE'],
    ['base-x', 'node_modules/base-x/LICENSE.md'],
  ];
  return files
    .map(([name, file]) => name + '\n\n' + readFileSync(join(project, file), 'utf8').trim())
    .join('\n\n\n');
}

export async function portableKit(project, opts, define) {
  const web = join(project, 'web');
  const pkg = { ...opts, write: false };
  const ink = {};
  for (const name of readdirSync(join(web, 'art'))) {
    if (!name.startsWith('sleeve-') || !name.endsWith('.webp')) continue;
    ink['/art/' + name] = createHash('sha256')
      .update(readFileSync(join(web, 'art', name)))
      .digest('hex');
  }
  const config = { ...define, __COVER_DIGESTS__: JSON.stringify(ink) };
  const [script, style] = await Promise.all([
    build({ ...pkg, entryPoints: [join(web, 'portable.js')], format: 'iife', define: config }),
    build({ ...pkg, entryPoints: [join(web, 'portable.css')] }),
  ]);
  const source = script.outputFiles[0].text.replaceAll(/\r\n?/g, '\n');
  if (/<\/script/i.test(source)) throw Error('Unsafe script embedding.');
  const digest = createHash('sha256').update(source).digest('base64');
  return {
    format: 1,
    source,
    digest,
    style: embeddedStyle(web, style.outputFiles[0].text),
    credits: notices(project),
    music: embeddedRecordings(),
  };
}

// Keep the eight small backgrounds, physical controls and portraits once
// per document. The first rule is also the index for web/packed-art.js.
export function embeddedStyle(web, text) {
  const files = new Map();
  const images = [];
  const css = text.replace(/url\(["']?\/([a-z0-9/.-]+)["']?\)/gi, (_, path) => {
    if (!/^(art\/[\w-]+\.webp|fonts\/[\w-]+\.woff2)$/.test(path))
      throw Error('Unexpected asset ' + path);
    const file = path.replace(/^(art\/scene-\d)\.webp$/, '$1-sm.webp');
    if (!files.has(file)) {
      const bytes = readFileSync(join(web, file)).toString('base64');
      // Font sources cannot reference CSS variables.
      if (file.endsWith('.woff2')) files.set(file, 'url(data:font/woff2;base64,' + bytes + ')');
      else {
        const name = '--packed-' + images.length;
        images.push(name + ':url(data:image/webp;base64,' + bytes + ');');
        files.set(file, 'var(' + name + ')');
      }
    }
    return files.get(file);
  });
  if (/<\/style|url\(["']?\//i.test(css)) throw Error('Unexpected external style or asset.');
  return ':root{' + images.join('') + '}' + css;
}
