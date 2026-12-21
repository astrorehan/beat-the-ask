import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex } from '@noble/hashes/utils';
import { openEdition } from './edition.js';
import { samples } from '../shared/samples.js';

// The two published examples are independent rooms. Bind the comparison
// to both raw files before validating the receipts and the embedded taps.
const digest = {
  first: 'a901db1afc03b367b2c84124816c0dda0364b04c415e078f6f8b662088f1e1ba',
  second: '7b227b3f975cff4cf5c0a3a5dff9c1f4803771fcaa4c3454452510a5d8b6719a',
};
const check = (ok) => {
  if (!ok) throw Error('The recordings do not match the published takes.');
};
async function examine(text, name, replay) {
  check(typeof text === 'string' && text.length < 500000);
  check(bytesToHex(sha256(new TextEncoder().encode(text))) === digest[name]);
  const edition = JSON.parse(text);
  const { operator, binary, cluster } = edition.source;
  check(cluster === 'local-rpc');
  const { r, story, verified, baseCommits, inputs, signatures } = await openEdition(
    edition,
    operator,
  );
  check(verified.size === 3 && baseCommits === 3 && inputs === 64 && story?.first);
  check(operator === samples[name].operator && edition.links.lead === samples[name].sale);
  const turns = {};
  for (const { receipt, p, check: proof } of verified.values()) {
    if (replay) replay(receipt, operator, binary);
    if (p.action === 'finish' || p.action === 'buy') {
      check(proof.beats.length === 32);
      turns[p.action] = proof.beats;
    }
  }
  return { r, turns, story, signatures, baseCommits, operator, binary };
}

export async function comparePair(raw, replay) {
  const first = await examine(raw.first, 'first', replay);
  const second = await examine(raw.second, 'second', replay);
  check(first.operator !== second.operator && first.r.mint !== second.r.mint);
  check(first.binary === second.binary);
  for (const name of ['asset', 'mix', 'prices', 'lanes', 'firstMs', 'intervals'])
    check(JSON.stringify(first.r[name]) === JSON.stringify(second.r[name]));
  check(first.story.ask === second.story.ask && first.story.minimum === second.story.minimum);
  const changes = [];
  for (const role of ['finish', 'buy']) {
    const a = first.turns[role],
      b = second.turns[role];
    for (let i = 0; i < 32; i++) {
      check(a[i].beat === i + 1 && b[i].beat === i + 1 && a[i].lane === b[i].lane);
      if (a[i].points !== b[i].points) changes.push({ role, first: a[i], second: b[i] });
    }
  }
  check(changes.length === 1);
  return { first, second, change: changes[0] };
}

export function salesSummary({ first, second, change }) {
  function take(verified, hit) {
    const { r, story } = verified;
    return {
      ask: story.ask,
      offset: hit.offset,
      score: r.backing.points,
      offer: story.quote.publicPrice,
      total: story.quote.total,
      seller: story.quote.seller,
      helper: story.quote.helper,
    };
  }
  return {
    record: { asset: second.r.asset, mix: second.r.mix, prices: second.r.prices },
    beat: change.first.beat,
    lanes: second.r.lanes,
    minimum: second.story.minimum,
    pass: second.story.assist,
    buyer: second.story.notes,
    first: take(first, change.first),
    second: take(second, change.second),
  };
}
