// Optional, read-only mount of a finished Beat the Ask release. Resolve and
// verify a fixed list once, before accepting connections. No request path or
// name from an external manifest is ever passed to the filesystem.
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import files from '../assets/demo-files.json' with { type: 'json' };

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.wav': 'audio/wav',
  '.mid': 'audio/midi',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '': 'text/plain; charset=utf-8',
};
const digest = (bytes, enc = 'hex') => createHash('sha256').update(bytes).digest(enc);
const insist = (value) => {
  if (!value)
    throw Error(
      'Incomplete or changed demo. Use a clean, extracted Beat-the-Ask.zip with SHA256SUMS.',
    );
};
export function offlinePolicy(bytes) {
  const doc = bytes.toString('utf8');
  const scripts = [...doc.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  insist(scripts.length === 1);
  const directive = "script-src 'sha256-" + digest(scripts[0][1], 'base64') + "'";
  insist(doc.includes(directive));
  return [
    "default-src 'none'",
    directive,
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "connect-src 'none'",
    "form-action 'none'",
    'worker-src blob:',
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "style-src 'unsafe-inline'",
    'font-src data:',
  ].join('; ');
}
// Allow seeking in the WAV tracks without fetching the entire song.
// Single ranges only. Fall back to the full representation on If-Range miss.
function range(value, size) {
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(value);
  if (!parts || !(parts[1] || parts[2])) return null;
  const [a, b] = parts.slice(1).map(Number);
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) return null;
  const first = parts[1] ? a : Math.max(0, size - b);
  const last = parts[1] && parts[2] ? Math.min(b, size - 1) : size - 1;
  return first > last ? null : [first, last];
}
export function loadDemo(dir) {
  const root = realpathSync(dir);
  const map = new Map();
  let total = 0;
  function read(name, limit) {
    const path = join(root, name);
    insist(realpathSync(path) === path);
    const info = statSync(path);
    total += info.size;
    insist(info.isFile() && info.size > 0 && info.size <= limit && total <= 128 * 1024 * 1024);
    return readFileSync(path);
  }
  const manifest = read('SHA256SUMS', 12000);
  const expected = new Map();
  for (const line of manifest.toString('utf8').trimEnd().split(/\r?\n/)) {
    const [sum, name, ...rest] = line.split('  ');
    insist(/^[0-9a-f]{64}$/.test(sum) && files.includes(name) && !expected.has(name) && !rest.length);
    expected.set(name, sum);
  }
  insist(expected.size === files.length);
  for (const name of [...files, 'SHA256SUMS']) {
    const bytes = name === 'SHA256SUMS' ? manifest : read(name, 80 * 1024 * 1024);
    const sum = digest(bytes);
    insist(name === 'SHA256SUMS' || sum === expected.get(name));
    const ext = extname(name);
    const type = mime[ext];
    insist(type);
    const csp = ext === '.html' ? offlinePolicy(bytes) : null;
    const media = ext === '.wav';
    const packed = bytes.length > 800 && /text|json/.test(type) ? gzipSync(bytes) : null;
    const etag = (packed ? 'W/' : '') + '"' + sum + '"';
    map.set('/demo/' + name, { bytes, type, media, csp, packed, etag });
  }
  // Keep /demo/index.html byte-identical to the ZIP. The directory alias
  // alone advertises that a playable shop is available at this origin.
  const index = map.get('/demo/index.html');
  const page = Buffer.from(
    index.bytes.toString('utf8').replace('<html lang="en">', '<html lang="en" data-shop>'),
  );
  map.set('/demo/', {
    ...index,
    bytes: page,
    packed: gzipSync(page),
    etag: 'W/"' + digest(page) + '"',
  });
  return function serve(req, res, path) {
    if (path === '/demo') {
      res.writeHead(308, { Location: '/demo/' });
      res.end();
      return true;
    }
    const item = map.get(path);
    if (!item) return false;
    const { bytes, type, media, csp, packed, etag } = item;
    const headers = req.headers;
    res.setHeader('Content-Type', type);
    if (csp) res.setHeader('Content-Security-Policy', csp);
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.setHeader('ETag', etag);
    if (packed) res.setHeader('Vary', 'Accept-Encoding');
    if (media) res.setHeader('Accept-Ranges', 'bytes');
    if (headers['if-none-match'] === etag) {
      res.writeHead(304);
      res.end();
      return true;
    }
    let body = bytes,
      status = 200;
    if (
      media &&
      req.method === 'GET' &&
      headers.range &&
      (!headers['if-range'] || headers['if-range'] === etag)
    ) {
      const span = range(headers.range, bytes.length);
      if (!span) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + bytes.length, 'Content-Length': 0 });
        res.end();
        return true;
      }
      const [first, last] = span;
      status = 206;
      body = bytes.subarray(first, last + 1);
      res.setHeader('Content-Range', `bytes ${first}-${last}/${bytes.length}`);
    } else if (packed && /\bgzip\b/.test(headers['accept-encoding'] ?? '')) {
      body = packed;
      res.setHeader('Content-Encoding', 'gzip');
    }
    res.writeHead(status, { 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  };
}
