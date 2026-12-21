import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shop } from '../server/shop.mjs';
import { customer, single } from './customer.mjs';
import { purchaseCandidate, verifyPurchase } from '../web/purchase-recovery.js';

function twoApprovals() {
  const shop = new Shop({ stock: single });
  const buyer = customer(shop);
  buyer.act('join');
  const approve = () => {
    const data = buyer.prepare('buy', { expected: 12800, played: false }, 1);
    return {
      before: structuredClone(data.state),
      intent: data.intent,
      proposal: data.proposal,
      approved: buyer.signIntent(data),
    };
  };
  const first = approve();
  const second = approve();
  const sale = shop.complete(second.approved);
  return {
    first,
    second,
    state: shop.state(),
    receipt: shop.storage.receipt(sale.receipt),
    shop,
  };
}

test('recovery distinguishes two valid approvals for the same buyer, listing and price', async () => {
  const { first, second, state, receipt, shop } = twoApprovals();
  const record = purchaseCandidate(state, second);
  assert.equal(record.proof.sale, receipt.signature);
  await verifyPurchase(second, record, receipt);
  assert.equal(purchaseCandidate(state, first), record);
  await assert.rejects(verifyPurchase(first, record, receipt), /did not match/);
  for (const field of ['approved', 'proposal']) {
    const mixed = { ...second, [field]: first[field] };
    await assert.rejects(verifyPurchase(mixed, record, receipt), /did not match/);
  }
  assert.throws(() => shop.complete(second.approved), { code: 'Timeout' });
  assert.throws(() => shop.complete(first.approved), { code: 'Revision' });
  assert.equal(shop.market().tradeCount, 1);
  assert.equal(shop.state().players[0].balance, 25600);
});

test('a different shop, transfer, changed history or altered proof cannot confirm a pending purchase', async () => {
  const { second, state, receipt } = twoApprovals();
  const record = state.records[0];
  for (const change of [
    (s) => (s.operator = record.owner),
    (s) => (s.market = record.mint),
    (s) => (s.cluster = 'local-rpc'),
    (s) => (s.eventId = second.before.eventId),
    (s) => s.history.shift(),
    (s) => (s.history[0].signature = ''),
    (s) => (s.records[0].proof.latest = record.proof.press),
    (s) => (s.records[0].owner = record.artist),
    (s) => (s.records[0].revision += 2),
    (s) => s.records[0].sale.price--,
  ]) {
    const changed = structuredClone(state);
    change(changed);
    assert.equal(purchaseCandidate(changed, second), null);
  }
  const altered = structuredClone(receipt);
  altered.payload.time++;
  await assert.rejects(verifyPurchase(second, record, altered), /verification failed/);
  const wrongTake = structuredClone(record);
  wrongTake.lead.notes[1]++;
  await assert.rejects(verifyPurchase(second, wrongTake, receipt), /did not match/);
  const withoutCommit = structuredClone(receipt);
  delete withoutCommit.payload.settlement;
  await assert.rejects(verifyPurchase(second, record, withoutCommit));
});
