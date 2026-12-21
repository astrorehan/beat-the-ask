// Publish only the demo, hosted arcade and read-only players. The shop uses a
// persistent process and private storage, so it runs separately.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import files from '../assets/demo-files.json' with { type: 'json' };

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const site = join(dist, 'site');
await mkdir(site, { recursive: true });
for (const name of [
  'art',
  'fonts',
  'music',
  'favicon.svg',
  'arcade.js',
  'arcade.css',
  'devnet.html',
  'example.html',
  'turntable.html',
  'turntable.js',
  'turntable.css',
]) {
  await cp(join(dist, name), join(site, name), { recursive: true });
}
const arcade = await readFile(join(dist, 'arcade.html'), 'utf8');
await writeFile(join(site, 'arcade.html'), arcade.replace('<html ', '<html data-site '));

// Keep the self-contained Arcade.html download separate from /arcade.html.
const checks = [];
for (const name of files) {
  let bytes = await readFile(join(root, 'showcase', name));
  const path = name === 'Arcade.html' ? 'downloads/Arcade.html' : name;
  if (name === 'index.html') {
    bytes = Buffer.from(
      bytes
        .toString('utf8')
        .replace('<html lang="en">', '<html lang="en" data-site>')
        .replace(
          '<!-- public-site-links -->',
          '<a href="https://github.com/astrorehan/beat-the-ask">GitHub</a>',
        )
        .replaceAll('href="Arcade.html', 'href="downloads/Arcade.html'),
    );
  }
  await mkdir(dirname(join(site, path)), { recursive: true });
  await writeFile(join(site, path), bytes);
  checks.push(createHash('sha256').update(bytes).digest('hex') + '  ' + path);
}
await writeFile(join(site, 'SHA256SUMS'), checks.join('\n') + '\n');
