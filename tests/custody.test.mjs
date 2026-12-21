import { test } from 'node:test';
import assert from 'node:assert/strict';
import packet from '../assets/ownership.json' with { type: 'json' };
import { samples } from '../shared/samples.js';
import { followToken } from '../scripts/custody.mjs';
import { openEdition } from '../web/edition.js';
import { mixStory } from '../web/album-mix.js';
import { soundData } from '../audio/score.js';

test('the same music carries its original price through the separate direct resale', async () => {
  const { operator, resale: id } = samples.custody;
  const { edition, transfers } = packet;
  const resale = {
    ...edition,
    links: { ...edition.links, latest: id },
    receipts: [...edition.receipts, transfers.at(-1)],
  };
  const { r, story, verified } = await openEdition(resale, operator);
  const score = soundData(r, 'b');
  assert.equal(r.trades, 2);
  assert.equal(r.sale.price, 12000);
  assert.equal(story.sale.price, 8600);
  assert.equal(verified.get(id).check.sale.played, false);
  const labels = mixStory(score, { story, resold: true });
  assert.equal(labels.Duet, 'Original duet · Paid 86 cr · Helper earned 1 cr');
  assert.equal(labels.Solo, 'If solo · Would pay 96 cr');
});

test('the custody replay rejects omissions, out-of-order receipts, substituted accounts and a false ending', async () => {
  const operator = samples.custody.operator;
  const initial = await openEdition(packet.edition, operator);
  for (const change of [
    (p) => p.transfers.splice(1, 1),
    (p) => p.transfers.splice(2, 1, p.transfers[1]),
    (p) => p.transfers.push(p.transfers[0]),
    (p) =>
      (p.transfers[0].payload.snapshot.recordBefore = p.transfers[1].payload.snapshot.recordBefore),
    (p) =>
      (p.transfers[0].payload.snapshot.marketBefore =
        p.transfers.at(-1).payload.snapshot.marketAfter),
    (p) =>
      (p.transfers[0].payload.snapshot.auxAfter[1].data =
        p.transfers[0].payload.snapshot.auxBefore[1].data),
    (p) => (p.transfers[0].payload.mint = p.transfers[0].payload.actor),
    (p) => (p.transfers[4] = p.edition.receipts.find((x) => x.signature === p.edition.links.lead)),
  ]) {
    const altered = structuredClone(packet);
    change(altered);
    await assert.rejects(followToken(altered, { operator, initial }));
  }
  await assert.rejects(followToken(packet, { operator: samples.first.operator }));
});
