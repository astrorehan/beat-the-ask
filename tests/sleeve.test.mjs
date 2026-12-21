import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sealImage } from '../web/press-print.js';
import { insertMusic, readMusic, openMusicFile } from '../web/sleeve-file.js';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
const data = { format: 'bta.png.v1', edition: { score: '100' }, cover: 'SGVsbG8=' };
test('an explicit PNG text field round trips without changing the image data', async () => {
  const pressed = insertMusic(png, data);
  const original = png.subarray(0, png.length - 12);
  assert.ok(original.equals(pressed.subarray(0, original.length)));
  assert.ok(png.subarray(-12).equals(pressed.subarray(-12)));
  assert.match(Buffer.from(pressed).toString('latin1'), /iTXtBeat the Ask/);
  const { format, ...packet } = data;
  assert.deepEqual(readMusic(pressed), packet);
  assert.deepEqual(await openMusicFile(new Blob([pressed])), packet);
  assert.throws(() => insertMusic(pressed, packet));
});
test('stripped, corrupted, truncated or oversized sleeves fail closed', async () => {
  const complete = insertMusic(png, data);
  assert.throws(() => readMusic(png), /No music/);
  const broken = complete.slice();
  broken[broken.length - 20] ^= 1;
  assert.throws(() => readMusic(broken), /changed/);
  for (const cut of [0, 7, 16, complete.length - 1])
    assert.throws(() => readMusic(complete.slice(0, cut)));
  const longer = complete.slice();
  longer[8] = 255;
  assert.throws(() => readMusic(longer));
  await assert.rejects(openMusicFile({ size: 11_000_000 }), /10 MB/);
});

test('PNG export finishes once even when the browser delays its canvas callback', async () => {
  let pending,
    fallbacks = 0;
  const canvas = {
    toBlob(done) {
      pending = done;
    },
    toDataURL(type) {
      fallbacks++;
      assert.equal(type, 'image/png');
      return 'data:image/png;base64,' + png.toString('base64');
    },
  };
  const file = await sealImage(canvas, data);
  assert.equal(file.type, 'image/png');
  pending(null);
  const bytes = new Uint8Array(await file.arrayBuffer());
  assert.deepEqual(readMusic(bytes).edition, data.edition);
  assert.equal(fallbacks, 1);
  const fast = await sealImage({ toBlob: (done) => done(new Blob([png])) }, data);
  assert.deepEqual(new Uint8Array(await fast.arrayBuffer()), bytes);
});
