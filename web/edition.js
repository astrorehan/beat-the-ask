// A portable listening copy contains public receipts. Notes, title, prices,
// visual index and mix are read back from signed account bytes. No client
// account, cookies, secret keys, mutable ownership claim or RPC is needed.
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, concatBytes, utf8ToBytes as utf8 } from '@noble/hashes/utils';
import { encodeSorted } from '../shared/canonical.js';
import { decodeRecord } from '../shared/accounts.js';
import {
  from64,
  tokenAddress,
  deriveAddress,
  addressBytes,
  tag,
  readMessage,
} from '../shared/consent.js';
import { PINS } from '../shared/archives.js';
import { isDevnetSale, isDevnetResale } from '../shared/samples.js';
import { chart, PROGRAM_ID, review } from '../shared/rules.js';
import { checkReceipt } from './check-receipt.js';

const roles = ['press', 'latest', 'lead', 'backing', 'assist'];
const same = (a, b) => encodeSorted(a) === encodeSorted(b);
const voice = (t) => [t.player, t.notes, t.points];
export function sameEdition(r, candidate) {
  const copies = [
    'authority',
    'serial',
    'mint',
    'artist',
    'source',
    'asset',
    'artwork',
    'title',
    'mix',
    'firstMs',
    'prices',
    'intervals',
    'lanes',
  ];
  return copies.every((field) => same(r[field], candidate[field]));
}

function assert(value) {
  if (!value) throw Error('This listening copy does not match the signed recording.');
}
function recordFrom(data, p) {
  const r = decodeRecord(from64(data));
  assert(r.mint === p.mint && r.authority === p.operator && r.serial === p.serial);
  assert(r.custody === tokenAddress(p.record, p.mint));
  assert(r.asset <= 2 && r.mix <= 2 && r.artwork <= 7 && [1, 2].includes(r.source));
  assert(/^[A-Za-z0-9 .!?'-]{1,24}$/.test(r.title) && r.title.trim() === r.title);
  assert(r.firstMs > 0 && Number.isFinite(new Date(r.firstMs).getTime()));
  assert(same(chart(r.prices), r.lanes));
  for (const t of [r.lead, r.backing, r.assist, r.run]) {
    assert(
      t.notes.every((code) => code <= 181) &&
        review(t.notes).points === t.points &&
        (!t.points || !!t.player),
    );
  }
  return r;
}

function original(r, p) {
  const archive = r.source === 1;
  assert(p.actor === r.artist && p.action === (archive ? 'press_archive' : 'press'));
  const raw = from64(p.transaction.bytes);
  const { instructions } = readMessage(raw.slice(1 + raw[0] * 64));
  const ix = instructions[0],
    d = ix.data;
  assert(
    instructions.length === 2 &&
      ix.program === PROGRAM_ID &&
      same(ix.accounts, [p.operator, p.actor, p.market, p.record]),
  );
  assert(d.length === (archive ? 372 : 43) && tag(p.action).every((n, i) => n === d[i]));
  assert(d[8] === r.asset && d[9] === r.artwork && d[10] === r.mix);
  const title = new Uint8Array(24);
  title.set(utf8(r.title));
  assert(title.every((n, i) => n === d[11 + i]));
  if (archive) {
    const bytes = d.slice(44);
    const digest = sha256(concatBytes(utf8('bta.archive.v1'), Uint8Array.of(r.asset), bytes));
    assert(PINS[d[43]] === bytesToHex(digest));
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    assert(Number(view.getBigUint64(0, true)) === r.firstMs);
    for (let i = 0; i < 32; i++) {
      assert(view.getUint16(8 + 2 * i, true) === r.intervals[i]);
      assert(Number(view.getBigUint64(72 + 8 * i, true)) === r.prices[i]);
    }
  }
}
export async function openEdition(data, expectedOperator) {
  const { source, receipts, links, format } = data;
  assert(format === 'bta.listening-copy.v1');
  assert(
    source?.operator &&
      (['local', 'local-rpc'].includes(source.cluster) || isDevnetSale(data) || isDevnetResale(data)),
  );
  if (expectedOperator) assert(expectedOperator === source.operator);
  assert(source.market === deriveAddress(PROGRAM_ID, utf8('market'), addressBytes(source.operator)));
  assert(links.press && links.latest && Object.keys(links).every((key) => roles.includes(key)));
  assert(Array.isArray(receipts) && receipts.length >= 1 && receipts.length <= roles.length);
  const ids = new Set(Object.values(links));
  assert(ids.size === receipts.length);
  let signatures = 0,
    inputs = 0,
    baseCommits = 0;
  const verified = new Map();
  for (const receipt of receipts) {
    const id = receipt.signature;
    assert(ids.has(id) && !verified.has(id));
    const check = await checkReceipt(receipt, source, id);
    const p = receipt.payload;
    signatures += check.signatures;
    baseCommits += check.baseCommits;
    inputs += check.notes;
    const after = recordFrom(p.snapshot.recordAfter, p);
    verified.set(id, { after, receipt, p, check });
  }
  const origin = verified.get(links.press);
  const current = verified.get(links.latest);
  const r = current.after;
  original(origin.after, origin.p);
  for (const { after } of verified.values()) assert(sameEdition(after, r));
  const voices = {};
  for (const part of ['lead', 'backing', 'assist']) {
    const take = r[part],
      ref = links[part];
    if (!take.points) {
      assert(!ref);
      continue;
    }
    const signed = verified.get(ref);
    assert(signed?.p?.start && signed.p.actor === take.player && signed.check.notes > 0);
    const prior = recordFrom(signed.p.snapshot.recordBefore, signed.p);
    assert(sameEdition(prior, r) && same(voice(prior.run), voice(take)));
    assert([signed.after.lead, signed.after.assist].some((saved) => same(voice(saved), voice(take))));
    voices[part] = signed.check.notes;
  }
  // The sale which cut the lead may predate a resale. Only show an
  // assist as the first half if that exact signed pass preceded the buy.
  let story = null;
  const recorded = verified.get(links.lead);
  const sold = recorded?.check.sale;
  if (sold?.played && sold.sale.score && same(sold.notes, r.lead.notes)) {
    story = { ...sold };
    const earlier = verified.get(links.backing);
    if (
      sold.sale.assistance &&
      earlier &&
      earlier.p.action === 'finish' &&
      recorded.p.assistReceipt === links.backing &&
      earlier.p.actor === sold.sale.helper &&
      same(earlier.after.assist.notes, sold.assist) &&
      same(sold.assist, r.backing.notes)
    ) {
      const prior = recordFrom(earlier.p.snapshot.recordBefore, earlier.p);
      assert(
        prior.ask === sold.ask && prior.minimum === sold.minimum && prior.owner === sold.sale.seller,
      );
      story.first = { points: prior.assist.points, player: earlier.p.actor };
    }
  }
  return { r, signatures, inputs, voices, verified, story, baseCommits };
}

export async function verifiedEdition(room, record) {
  const { operator, market, cluster, binary } = room.state;
  const links = Object.fromEntries(
    roles.filter((role) => record.proof[role]).map((role) => [role, record.proof[role]]),
  );
  const ids = [...new Set(Object.values(links))];
  const receipts = await Promise.all(ids.map((id) => room.receipt(id)));
  const data = {
    format: 'bta.listening-copy.v1',
    source: { operator, market, cluster, binary },
    links,
    receipts,
  };
  const checked = await openEdition(data, operator);
  const { r } = checked;
  assert(sameEdition(r, record));
  for (const part of ['lead', 'backing', 'assist']) assert(same(voice(record[part]), voice(r[part])));
  return { data, checked };
}

export async function collectEdition(room, record) {
  return (await verifiedEdition(room, record)).data;
}

// An old duet can survive a resale, and a new overdub can replace the
// buyer's take. Only label the current price if it bought these two takes.
export async function purchasedDuet(room, record) {
  const { proof, sale, lead, backing } = record;
  if (
    !proof.sale ||
    proof.sale !== proof.lead ||
    !proof.backing ||
    lead.player !== sale?.buyer ||
    backing.player !== sale?.helper
  )
    return null;
  const { checked } = await verifiedEdition(room, record);
  const { story, r } = checked;
  if (!story?.first || !same(story.sale, r.sale) || !same(r.sale, sale)) return null;
  return story;
}

// Reconstruct the edition heard at a specific purchase. History is an index,
// never a source for title, payment, identity, or the actual performance.
export async function saleEdition(room, event) {
  const { operator, market, cluster, binary } = room.state;
  const current = room.state.records.find((r) => r.serial === event.serial);
  assert(current && event.action === 'buy' && event.recording?.latest === event.id);
  const links = Object.fromEntries(
    roles.filter((role) => event.recording[role]).map((role) => [role, event.recording[role]]),
  );
  const ids = Array.from(new Set(Object.values(links)));
  const data = {
    format: 'bta.listening-copy.v1',
    source: { operator, market, cluster, binary },
    links,
    receipts: await Promise.all(ids.map((id) => room.receipt(id))),
  };
  const checked = await openEdition(data, operator);
  const sale = checked.verified.get(event.id);
  assert(sale?.p.action === 'buy' && sale.check.sale && sameEdition(checked.r, current));
  assert(same(checked.r.sale, event.sale) && event.actor === checked.r.sale.buyer);
  return { edition: data, record: { ...checked.r, proof: links }, story: checked.story };
}
