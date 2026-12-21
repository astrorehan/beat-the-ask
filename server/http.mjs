import { openSession } from './session.mjs';
import { createServer } from 'node:http';
import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { RuleError, hash } from './codec.mjs';
import { subscribePrices } from './feeds.mjs';
import { replayLane } from './replay.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "style-src 'self' 'unsafe-inline'",
    "worker-src 'self' blob:",
    "form-action 'self'",
  ].join('; '),
  'Cache-Control': 'no-store',
};
const local = new Set(['localhost', '127.0.0.1', '[::1]']);
const noRoute = () => {
  throw new RuleError('No such resource.', 'Missing', 404);
};

// Caddy replaces X-Real-IP with the direct client address. Keep burst
// accounting bounded even if many visitors open the demo at once.
function publicTraffic() {
  const buckets = new Map();
  return (req, path) => {
    const key = req.headers['x-real-ip'] || req.socket.remoteAddress;
    const now = performance.now();
    const bucket = buckets.get(key) ?? { time: now, tokens: 60 };
    const cost = path.startsWith('/api/replay/') ? 15 : path.startsWith('/api/') ? 2 : 0.25;
    bucket.tokens = Math.min(60, bucket.tokens + (now - bucket.time) * 0.02);
    bucket.time = now;
    if (bucket.tokens < cost) throw new RuleError('Please slow down and try again.', 'Limit', 429);
    bucket.tokens -= cost;
    buckets.delete(key);
    buckets.set(key, bucket);
    if (buckets.size > 1024) buckets.delete(buckets.keys().next().value);
  };
}

function filesAt(root, demo) {
  const map = new Map();
  function collect(dir, prefix) {
    const entries = readdirSync(dir, { withFileTypes: true });
    const files = new Set(entries.filter((e) => e.isFile()).map((e) => e.name));
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const path = join(dir, entry.name),
        url = prefix + '/' + entry.name;
      if (entry.isDirectory()) collect(path, url);
      else if (entry.isFile()) {
        const type = MIME[extname(entry.name)];
        if (!type) continue;
        // Only the optional mounted demo changes the store's small HTML shell.
        if (url === '/index.html' && demo) {
          const bytes = Buffer.from(
            readFileSync(path, 'utf8').replace('<html lang="en">', '<html lang="en" data-demo>'),
          );
          map.set(url, {
            type,
            bytes,
            size: bytes.length,
            etag: 'W/"' + hash(bytes).toString('hex') + '"',
          });
          continue;
        }
        // The read-only build contains gzip sidecars. Keep metadata in RAM
        // and stream only files from this index, never a request-supplied path.
        const { size, mtimeMs } = statSync(path);
        const packed = files.has(entry.name + '.gz')
          ? { path: path + '.gz', size: statSync(path + '.gz').size }
          : null;
        map.set(url, { type, path, size, packed, etag: `W/"${size}-${mtimeMs}"` });
      }
    }
  }
  if (root) collect(root, '');
  return map;
}
function json(res, value, status = 200, extra = {}) {
  const body = Buffer.from(JSON.stringify(value));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    ...extra,
  });
  res.end(body);
}
async function readInput(req) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
    throw new RuleError('Send an application/json body.', 'Media', 415);
  const bytes = [],
    max = 4096;
  let size = 0;
  if (Number(req.headers['content-length']) > max)
    throw new RuleError('Request too large.', 'Size', 413);
  for await (const chunk of req) {
    if ((size += chunk.length) > max) throw new RuleError('Request too large.', 'Size', 413);
    bytes.push(chunk);
  }
  let value;
  try {
    value = JSON.parse(Buffer.concat(bytes).toString('utf8'));
  } catch {}
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new RuleError('Expected a JSON object.', 'JSON', 400);
  return value;
}

// No upstream connections while nobody is listening. A stale or interrupted
// feed stops new presses until the on-chain ring has filled again.
export function storefront({
  shop,
  root = null,
  demo = null,
  live = true,
  subscribe = subscribePrices,
  localOnly = true,
  publicOrigin = null,
  concert = null,
  log = console.error,
  graceMs = 20_000,
}) {
  if (
    concert &&
    (publicOrigin ||
      !localOnly ||
      !['local-rpc', 'devnet'].includes(concert.shop.rt.cluster) ||
      (concert.shop.rt.cluster === 'devnet' && !concert.code))
  )
    throw Error('Live rooms require a private host and a separate operator.');
  const guestServer = concert ? storefront({ shop: concert.shop, live: false, log }) : null;
  const state = () =>
    concert ? { ...shop.state(), roomMode: concert.shop.rt.cluster } : shop.state();
  const clients = new Set();
  const proxyHost = publicOrigin && new URL(publicOrigin).host;
  const limit = publicOrigin ? publicTraffic() : null;
  const replays = replayLane();
  const staticFiles = filesAt(root, demo);
  const previous = shop.onChange;
  let disconnect = null,
    cooldown = null,
    heartbeat = null;
  function emit(event, payload) {
    if (!clients.size) return;
    const data = 'event: ' + event + '\ndata: ' + JSON.stringify(payload) + '\n\n';
    for (const res of clients) {
      if (res.destroyed || res.writableLength > 256 * 1024) res.destroy();
      else res.write(data);
    }
  }
  shop.onChange = (event, payload) => {
    previous(event, payload);
    emit(event, event === 'state' ? state() : payload);
  };
  function warm() {
    clearTimeout(cooldown);
    if (!heartbeat) {
      heartbeat = setInterval(() => {
        for (const res of clients) res.write(': keep-alive\n\n');
      }, 15_000);
      heartbeat.unref();
    }
    if (!live || disconnect) return;
    disconnect = subscribe({
      onStatus: (status) => {
        shop.feedState = status;
        emit('feed', shop.feed());
      },
      onFrame: (frame) => {
        try {
          emit('feed', shop.observe(frame));
        } catch (err) {
          if (!(err instanceof RuleError)) log('Oracle sample was rejected.', err);
          shop.feedState = 'stale';
          emit('feed', shop.feed());
        }
      },
    });
  }
  function cool() {
    clearTimeout(cooldown);
    clearInterval(heartbeat);
    heartbeat = null;
    disconnect?.();
    disconnect = null;
    shop.feedState = 'offline';
  }
  function stream(req, res) {
    if (clients.size >= (publicOrigin ? 32 : 96))
      throw new RuleError('This listening room is full.', 'Capacity', 429);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
      Connection: 'keep-alive',
    });
    res.write('retry: 1600\nevent: state\ndata: ' + JSON.stringify(state()) + '\n\n');
    clients.add(res);
    res.once('close', () => {
      clients.delete(res);
      if (!clients.size) {
        cooldown = setTimeout(cool, graceMs);
        cooldown.unref();
      }
    });
    warm();
  }
  function file(req, res, path) {
    if (demo && path.startsWith('/demo') && demo(req, res, path)) return;
    const file = staticFiles.get(path === '/' ? '/index.html' : path);
    if (!file) noRoute();
    const arcade = path === '/arcade.html';
    if (arcade || path === '/turntable.html' || path === '/example.html' || path === '/devnet.html') {
      // The store can embed its own player. Imported records never need an
      // Internet connection, a wallet or permission to submit a form.
      res.setHeader(
        'Content-Security-Policy',
        [
          "default-src 'none'",
          "base-uri 'none'",
          arcade ? "frame-ancestors 'none'" : "frame-ancestors 'self'",
          "script-src 'self'",
          "connect-src 'none'",
          "style-src 'self' 'unsafe-inline'",
          'worker-src blob:',
          arcade ? "font-src 'self'" : 'font-src data:',
          arcade ? "img-src 'self' data: blob:" : 'img-src data: blob:',
          'media-src blob:',
          "form-action 'none'",
        ].join('; '),
      );
    }
    res.setHeader('ETag', file.etag);
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.setHeader('Vary', 'Accept-Encoding');
    if (req.headers['if-none-match'] === file.etag) {
      res.writeHead(304);
      res.end();
      return;
    }
    const gzip =
      file.packed && /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding'] ?? '');
    if (gzip) res.setHeader('Content-Encoding', 'gzip');
    const body = gzip ? file.packed : file;
    res.writeHead(200, { 'Content-Type': file.type, 'Content-Length': body.size });
    if (req.method === 'HEAD' || body.bytes)
      return res.end(req.method === 'HEAD' ? undefined : body.bytes);
    return pipeline(createReadStream(body.path), res);
  }
  function validateOrigin(req) {
    const { origin, host, 'sec-fetch-site': site } = req.headers;
    let target;
    try {
      target = new URL('http://' + host);
    } catch {}
    const publicHost = proxyHost === host;
    const sameSite = publicHost
      ? origin === publicOrigin
      : origin === 'http://' + host || origin === 'https://' + host;
    if (
      !host ||
      !target ||
      target.host !== host ||
      (localOnly && !local.has(target.hostname) && !publicHost) ||
      (origin !== undefined && !sameSite) ||
      (req.method === 'POST' && site && !['none', 'same-origin'].includes(site))
    )
      throw new RuleError('Visit the store directly to use this action.', 'Origin', 403);
  }
  async function route(req, res) {
    for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
    validateOrigin(req);
    const path = req.url.split('?')[0];
    if (limit && req.headers.host === proxyHost) limit(req, path);
    if (path.startsWith('/concert/api/')) {
      if (!guestServer) noRoute();
      if (
        req.method === 'POST' &&
        (req.headers.origin !== 'http://' + req.headers.host ||
          (concert.code && req.headers['x-room-code'] !== concert.code))
      )
        throw new RuleError('Enter the operator’s access code.', 'Access', 403);
      req.url = req.url.slice('/concert'.length);
      guestServer.server.emit('request', req, res);
      return;
    }
    if (req.method === 'GET') {
      if (path === '/api/state') return json(res, state());
      if (path === '/api/room') return json(res, { mode: concert?.shop.rt.cluster ?? null });
      if (path === '/api/time') return json(res, shop.timeProbe());
      if (path === '/api/health')
        return json(res, { status: 'ok', cluster: shop.rt.cluster, records: shop.records.size });
      if (path === '/api/events') return stream(req, res);
      if (path.startsWith('/api/replay/')) {
        const id = path.slice('/api/replay/'.length);
        const receipt = shop.storage.receipt(id);
        if (!receipt) noRoute();
        return json(res, await replays.run(receipt, shop.authority));
      }
      if (path.startsWith('/api/receipts/')) {
        const id = path.slice('/api/receipts/'.length);
        const body = shop.storage.receipt(id);
        if (!body) noRoute();
        return json(res, body, 200, {
          'Content-Disposition': 'attachment; filename="beat-the-ask-' + id.slice(0, 12) + '.json"',
        });
      }
    }
    if (req.method === 'POST') {
      if (path === '/api/session' && live && shop.rt.cluster === 'local')
        return json(res, openSession(shop, (await readInput(req))?.after));
      const action =
        path === '/api/prepare'
          ? 'prepare'
          : path === '/api/complete'
            ? 'complete'
            : path === '/api/tap'
              ? 'tap'
              : null;
      if (!action) noRoute();
      const input = await readInput(req);
      return json(res, await shop[action](input));
    }
    if (req.method === 'GET' || req.method === 'HEAD') return file(req, res, path);
    throw new RuleError('Unsupported method.', 'Method', 405);
  }
  const server = createServer({ requestTimeout: 15_000, headersTimeout: 12_000 }, (req, res) => {
    route(req, res).catch((err) => {
      if (res.destroyed) return;
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (err instanceof RuleError) json(res, { error: err.message, code: err.code }, err.status);
      else {
        log(err);
        json(
          res,
          {
            error: 'Store temporarily unavailable. Refresh to verify your last action.',
            code: 'Internal',
          },
          500,
        );
      }
    });
  });
  server.once('close', () => {
    if (guestServer) guestServer.close();
    replays.close();
    cool();
    shop.onChange = previous;
  });
  return {
    server,
    clients,
    close: () =>
      new Promise((resolve, reject) => {
        cool();
        server.close((err) =>
          err && err.code !== 'ERR_SERVER_NOT_RUNNING' ? reject(err) : resolve(),
        );
        for (const client of clients) client.end();
        server.closeAllConnections();
      }),
  };
}
