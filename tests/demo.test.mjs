import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import files from '../assets/demo-files.json' with { type: 'json' };
import { loadDemo } from '../server/demo.mjs';
import { storefront } from '../server/http.mjs';
import { Shop } from '../server/shop.mjs';
import { single } from './customer.mjs';

const sum = (bytes, output = 'hex') => createHash('sha256').update(bytes).digest(output);
const long = '0123456789'.repeat(300);
function sample(t, change) {
  const root = mkdtempSync(join(tmpdir(), 'bta-demo-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const script = "document.title = 'An example'";
  const html = `<html lang="en"><meta http-equiv="Content-Security-Policy" content="script-src 'sha256-${sum(script, 'base64')}'"><script>${script}</script></html>`;
  const map = [];
  for (const name of files) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    const data = change?.(name) ?? (name.endsWith('.html') ? html : long);
    writeFileSync(path, data);
    map.push(sum(data) + '  ' + name);
  }
  writeFileSync(join(root, 'not-served.txt'), 'private');
  writeFileSync(join(root, 'SHA256SUMS'), map.join('\n') + '\n');
  return root;
}

test('the demo mount verifies its allowlist, document digests and file contents', (t) => {
  const original = sample(t);
  assert.ok(loadDemo(original));
  writeFileSync(join(original, 'notices.txt'), 'modified');
  assert.throws(() => loadDemo(original), /changed demo/);
  const stale = sample(t, (name) => (name === 'index.html' ? '<script>unknown</script>' : null));
  assert.throws(() => loadDemo(stale), /changed demo/);
  const changed = sample(t);
  writeFileSync(join(changed, 'SHA256SUMS'), sum('private') + '  not-served.txt\n', { flag: 'a' });
  assert.throws(() => loadDemo(changed), /changed demo/);
  if (process.platform !== 'win32') {
    const linked = sample(t);
    unlinkSync(join(linked, 'notices.txt'));
    symlinkSync(join(linked, 'cover.webp'), join(linked, 'notices.txt'));
    assert.throws(() => loadDemo(linked), /changed demo/);
  }
});

test('the shop serves approved demo media with byte ranges and keeps the app isolated', async (t) => {
  const root = sample(t);
  const demo = loadDemo(root);
  const audio = 'record/Afterglow-Side-A.wav';
  writeFileSync(join(root, audio), 'modified after startup');
  const service = storefront({ shop: new Shop({ stock: single }), live: false, demo });
  t.after(() => service.close());
  service.server.listen(0, '127.0.0.1');
  await once(service.server, 'listening');
  const base = 'http://127.0.0.1:' + service.server.address().port + '/demo';
  const get = (name, headers = {}, method = 'GET') => fetch(base + '/' + name, { method, headers });
  const redirect = await fetch(base, { redirect: 'manual' });
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), '/demo/');
  const index = await get('');
  assert.match(index.headers.get('content-security-policy'), /script-src 'sha256-/);
  assert.match(index.headers.get('content-security-policy'), /connect-src 'none'/);
  assert.ok((await index.text()).includes('data-shop'));
  assert.ok(!(await (await get('index.html')).text()).includes('data-shop'));
  const head = await get(audio, {}, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-type'), 'audio/wav');
  assert.equal(head.headers.get('accept-ranges'), 'bytes');
  assert.equal(+head.headers.get('content-length'), long.length);
  assert.equal(await head.text(), '');
  const etag = head.headers.get('etag');
  assert.equal((await get(audio, { 'If-None-Match': etag })).status, 304);
  for (const [value, first, last] of [
    ['0-0', 0, 0],
    ['30-45', 30, 45],
    ['2995-5000', 2995, 2999],
    ['80-', 80, 2999],
    ['-9', 2991, 2999],
    ['-4500', 0, 2999],
  ]) {
    const r = await get(audio, { Range: 'bytes=' + value, 'If-Range': etag });
    assert.equal(r.status, 206);
    assert.equal(r.headers.get('content-range'), `bytes ${first}-${last}/3000`);
    assert.equal(await r.text(), long.slice(first, last + 1));
  }
  const full = await get(audio, { Range: 'bytes=0-3', 'If-Range': '"other"' });
  assert.equal(full.status, 200);
  assert.equal(await full.text(), long);
  for (const invalid of ['-', '-0', '4-1', '3000-', '4-6,8-9', '500000000000000000-']) {
    const r = await get(audio, { Range: 'bytes=' + invalid });
    assert.equal(r.status, 416);
    assert.equal(r.headers.get('content-range'), 'bytes */3000');
  }
  for (const bad of [
    'not-served.txt',
    '.local/room.json',
    'record//Afterglow.html',
    '%2e%2e%2fserver',
    'Beat-the-Ask.mp4',
    'record/Afterglow.mp4',
  ])
    assert.equal((await get(bad)).status, 404);
  assert.equal((await get(audio, { Origin: 'https://unrelated.invalid' })).status, 403);
  assert.equal((await get(audio, {}, 'POST')).status, 404);
  assert.equal((await get('record/Afterglow-Side-B.mid')).headers.get('content-type'), 'audio/midi');
  assert.equal(
    await (await get('record/Afterglow-Side-A.wav', { Range: 'bytes=2-6' })).text(),
    '23456',
  );
  assert.equal((await get('notices.txt')).headers.get('content-encoding'), 'gzip');
});
