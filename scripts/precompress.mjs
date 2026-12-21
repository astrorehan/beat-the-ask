// Run in the image builder, never in the memory-limited shop container.
import { createReadStream, createWriteStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';

for (const name of await readdir('dist', { recursive: true })) {
  if (!/\.(?:html|js|css|json|svg|txt|webmanifest)$/.test(name)) continue;
  const path = join('dist', name);
  if ((await stat(path)).size <= 800) continue;
  await pipeline(createReadStream(path), createGzip(), createWriteStream(path + '.gz'));
}
