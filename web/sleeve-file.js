// A PNG sleeve is an ordinary picture with one uncompressed UTF-8 iTXt
// entry. The JSON is visible to image metadata tools. Nothing in the PNG is
// treated as code, markup, a URL or a request to move a token.
const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const encode = (s) => new TextEncoder().encode(s);
const label = encode('Beat the Ask');
const head = encode('Beat the Ask\0\0\0\0\0');
const kind = encode('iTXt');
const MAX_FILE = 10_000_000,
  MAX_TEXT = 2_700_000;
const polynomial = Uint32Array.from({ length: 256 }, (_, index) => {
  let entry = index;
  for (let j = 0; j < 8; j++) entry = entry & 1 ? (entry >>> 1) ^ 0xedb88320 : entry >>> 1;
  return entry >>> 0;
});
const crc32 = (bytes) => {
  let n = 0xffffffff;
  for (const byte of bytes) n = (n >>> 8) ^ polynomial[(n ^ byte) & 255];
  return (n ^ 0xffffffff) >>> 0;
};
function ok(result, reason = 'The PNG is incomplete or damaged. Use the original downloaded file.') {
  if (!result) throw Error(reason);
}
function begins(array, header) {
  return header.every((n, i) => array[i] === n);
}
function chunk(body) {
  const out = new Uint8Array(12 + head.length + body.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, head.length + body.length);
  out.set(kind, 4);
  out.set(head, 8);
  out.set(body, 8 + head.length);
  view.setUint32(out.length - 4, crc32(out.subarray(4, out.length - 4)));
  return out;
}
function inspect(png) {
  ok(
    png instanceof Uint8Array && png.length <= MAX_FILE && begins(png, signature),
    'Choose a Beat the Ask PNG under 10 MB.',
  );
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let body,
    header = false,
    hasPixels = false,
    count = 0;
  for (let i = 8; i + 12 <= png.length;) {
    ok(++count <= 5000);
    const length = view.getUint32(i);
    const next = i + length + 12;
    ok(next <= png.length);
    const name = String.fromCharCode(...png.subarray(i + 4, i + 8));
    const content = png.subarray(i + 8, next - 4);
    if (name === 'IHDR') {
      ok(!header && length === 13 && i === 8);
      header = true;
    } else if (name === 'IDAT') hasPixels = true;
    else if (name === 'iTXt' && begins(content, label)) {
      ok(!body && begins(content, head) && length <= MAX_TEXT);
      ok(
        crc32(png.subarray(i + 4, next - 4)) === view.getUint32(next - 4),
        'The music data was changed or damaged.',
      );
      body = content.slice(head.length);
    } else if (name === 'IEND') {
      ok(length === 0 && header && hasPixels && next === png.length);
      return { end: i, body };
    }
    i = next;
  }
  ok(false);
}
export function insertMusic(png, packet) {
  const { end, body } = inspect(png);
  ok(!body, 'This image already carries a song.');
  const encoded = encode(JSON.stringify(packet));
  ok(head.length + encoded.length <= MAX_TEXT);
  const block = chunk(encoded);
  ok(png.length + block.length <= MAX_FILE, 'This sleeve is too big. Try the HTML download.');
  const out = new Uint8Array(png.length + block.length);
  out.set(png.subarray(0, end));
  out.set(block, end);
  out.set(png.subarray(end), end + block.length);
  return out;
}
export function readPacket(png) {
  const { body } = inspect(png);
  ok(body, 'No music data. Use the original PNG. Re-saving an image can remove its notes.');

  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
  } catch {
    ok(false, 'Damaged music data.');
  }
}
export function readMusic(png) {
  const data = readPacket(png);
  if (['bta.arcade.v1', 'bta.practice-press.v1'].includes(data?.format))
    throw Error('This is a practice take. Open it in the offline arcade under My takes.');
  ok(
    data?.format === 'bta.png.v1' &&
      typeof data.cover === 'string' &&
      data.cover.length <= 1_500_000 &&
      /^[a-zA-Z0-9+/]+={0,2}$/.test(data.cover),
    'Invalid music data. Use the original downloaded file.',
  );
  const opened = { edition: data.edition, cover: data.cover };
  // The optional reply travels beside the signed edition. Its own fields
  // are checked only after verifying the recording and its purchase.
  if (Object.hasOwn(data, 'challenge')) opened.challenge = data.challenge;
  return opened;
}

export async function pngBytes(file) {
  ok(
    file && typeof file.arrayBuffer === 'function' && file.size > 0 && file.size <= MAX_FILE,
    'Choose a Beat the Ask PNG under 10 MB.',
  );
  return new Uint8Array(await file.arrayBuffer());
}
export async function openMusicFile(file) {
  return readMusic(await pngBytes(file));
}
