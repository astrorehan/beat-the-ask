import { chart, validListing } from '../shared/rules.js';

// A guest pressing (or a new listing price) cannot use a catalog ID.
// Carry the chart inputs in a separate unsigned practice format. No URLs,
// wallet data, arbitrary JSON, reported grades or claimed ownership.
export const guestFormat = 'bta.practice-press.v1';
const invalid = () => {
  throw Error('Invalid practice pressing. Ask for the complete code.');
};
function check(r) {
  if (
    !Number.isSafeInteger(r.serial) ||
    r.serial < 1 ||
    r.serial > 0xffffffff ||
    !/^[A-Za-z0-9 .!?'\-]{1,24}$/.test(r.title) ||
    r.title.trim() !== r.title ||
    ![0, 1, 2].includes(r.asset) ||
    ![0, 1, 2].includes(r.mix) ||
    !Number.isInteger(r.artwork) ||
    r.artwork < 0 ||
    r.artwork > 7 ||
    !Number.isSafeInteger(r.firstMs) ||
    r.firstMs < 1 ||
    r.firstMs > 8_640_000_000_000_000 ||
    !validListing(r.ask, r.minimum) ||
    !Array.isArray(r.prices) ||
    r.prices.length !== 32 ||
    !r.prices.every((n) => Number.isSafeInteger(n) && n > 0 && n <= Number.MAX_SAFE_INTEGER / 2)
  )
    invalid();
}
function pack(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}
export function encodePress(r) {
  check(r);
  const bytes = [];
  function add(v) {
    if (!Number.isSafeInteger(v) || v < 0) invalid();
    while (v >= 128) {
      bytes.push(128 + (v % 128));
      v = Math.floor(v / 128);
    }
    bytes.push(v);
  }
  for (const n of [
    r.serial,
    r.artwork,
    r.mix,
    r.asset,
    r.ask / 100,
    r.minimum / 100,
    r.firstMs,
    r.title.length,
  ])
    add(n);
  for (const c of r.title) bytes.push(c.charCodeAt(0));
  let prior = 0;
  for (const p of r.prices) {
    const d = p - prior;
    add(d < 0 ? -d * 2 - 1 : d * 2);
    prior = p;
  }
  return pack(bytes);
}

export function decodePress(cut, records = []) {
  if (typeof cut !== 'string' || !/^[\w-]{52,410}$/.test(cut)) invalid();
  let bytes;
  try {
    bytes = Uint8Array.from(atob(cut.replaceAll('-', '+').replaceAll('_', '/')), (s) =>
      s.charCodeAt(0),
    );
  } catch {
    invalid();
  }
  let head = 0;
  function read() {
    let value = 0;
    for (let i = 0; i < 8; i++) {
      if (head >= bytes.length) invalid();
      const b = bytes[head++];
      value += (b % 128) * 128 ** i;
      if (!Number.isSafeInteger(value)) invalid();
      if (b < 128) return value;
    }
    invalid();
  }
  const [serial, artwork, mix, asset, ask, minimum, firstMs, size] = Array.from({ length: 8 }, read);
  if (size < 1 || size > 24) invalid();
  const title = String.fromCharCode(...bytes.slice(head, head + size));
  head += size;
  let prior = 0;
  const prices = Array.from({ length: 32 }, () => {
    const v = read();
    return (prior += v % 2 ? -(v + 1) / 2 : v / 2);
  });
  const base = {
    serial,
    title,
    artwork,
    mix,
    asset,
    ask: ask * 100,
    minimum: minimum * 100,
    firstMs,
    prices,
  };
  if (head !== bytes.length || encodePress(base) !== cut) invalid();
  const art = records.find((r) => r.artwork === artwork);
  const stock =
    art?.title === title &&
    art?.asset === asset &&
    art?.mix === mix &&
    art?.firstMs === firstMs &&
    art.prices.every((p, i) => p === prices[i]);
  const empty = { notes: [], points: 0, player: null };
  return {
    ...base,
    source: 0,
    sharedCut: cut,
    artist: stock ? 'house' : 'guest',
    owner: 'guest',
    inlineArt: stock ? art?.inlineArt : art?.guestArt,
    lanes: chart(prices),
    lead: empty,
    assist: empty,
    backing: empty,
  };
}
