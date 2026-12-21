import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { openEdition } from '../web/edition.js';
import { priceTrail } from '../web/sale.js';
import { verifyReceipt } from '../server/verify.mjs';
import { checkSettlement } from '../server/rpc/settlement.mjs';
import { decodeSettlement } from '../shared/settlement.js';
import { challengeFor, challengeResult, challengeLabel } from '../web/story.js';
import { Take, rehearsal } from '../web/take.js';

const bytes = readFileSync(new URL('../assets/afterglow.json', import.meta.url));
const example = JSON.parse(bytes);
test('the offline buyer challenge preserves the starting deal through a later listing', async () => {
  const { r, story } = await openEdition(example);
  const original = structuredClone(r);
  const resale = { ...r, ask: 7500, minimum: 3500, owner: r.artist };
  const match = challengeFor(story, resale);
  assert.equal(match.label, 'Beat 86 cr');
  assert.equal(match.prices[0], 10800);
  assert.equal(match.prices[32], 8600);
  const take = new Take(rehearsal(match.base, 0, 'offline-reader'));
  for (let i = 0; i < 32; i++) {
    const lane = take.record.lanes[i];
    take.localStrike(i, lane, 500 * i);
    if (i === 15) assert.equal(take.status().quote.total, 8600);
  }
  assert.equal(take.status().quote.total, 6400);
  assert.equal(challengeResult(story, 64).difference, 2200);
  assert.equal(challengeResult(story, 32).difference, 0);
  assert.equal(challengeResult(story, 0).difference, -2200);
  assert.equal(challengeLabel({ ...story, quote: { total: 6400 } }), 'Match 64 cr');
  assert.deepEqual(r, original);
  assert.equal(resale.ask, 7500);
});
test('the packaged duet came from the validator pair and has two reproducible prices', async () => {
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    '7b227b3f975cff4cf5c0a3a5dff9c1f4803771fcaa4c3454452510a5d8b6719a',
  );
  const { story, inputs, verified, r, baseCommits, signatures } = await openEdition(example);
  assert.equal(baseCommits, 3);
  assert.equal(signatures, 158);
  assert.equal(inputs, 64);
  assert.equal(r.serial, 1);
  assert.equal(verified.size, 3);
  const pass = priceTrail(story, true),
    buy = priceTrail(story);
  for (const path of [pass, buy]) {
    assert.equal(path.length, 33);
    for (let i = 1; i < path.length; i++)
      assert.ok(path[i].points >= path[i - 1].points && path[i].amount <= path[i - 1].amount);
  }
  assert.deepEqual(
    [pass[0].amount, pass.at(-1).amount, buy[0].amount, buy.at(-1).amount],
    [12800, 8800, 10800, 8600],
  );
  assert.deepEqual(
    [pass.at(-1).points, buy.at(-1).points, story.quote.seller, story.quote.helper],
    [40, 32, 8500, 100],
  );
  for (const { receipt, p } of verified.values()) {
    assert.equal(p.cluster, 'local-rpc');
    assert.ok(p.settlement.observedBase.slot > 0);
    const result = verifyReceipt(receipt, example.source.operator);
    assert.equal(result.action, p.action);
    if (result.action === 'buy') assert.equal(result.payment, buy.at(-1).amount);
  }
});

test('a validator commit must include the right accounts, operation and Ed25519 signature', () => {
  const sale = example.receipts.find((row) => row.payload.action === 'buy').payload;
  const tx = sale.settlement.observedBase;
  const validator = 'mAGicPQYBMvcYveUZA5F5UNNwyHvfYh5xkLS2Fr1mev';
  const target = [sale.market, sale.record];
  assert.equal(tx.version, 1);
  assert.ok(checkSettlement(tx, target, validator));
  assert.throws(() => checkSettlement(tx, [sale.market, sale.mint], validator));
  assert.throws(() => checkSettlement(tx, target, validator, true));
  assert.throws(() => checkSettlement(tx, target, sale.operator));
  assert.throws(() =>
    checkSettlement({ ...tx, signature: sale.transaction.signature }, target, validator),
  );
  assert.throws(() => checkSettlement({ ...tx, version: 0 }, target, validator));
  assert.throws(() => checkSettlement({ ...tx, slot: 0 }, target, validator));
  const bytes = Buffer.from(tx.bytes, 'base64');
  const { messageBytes } = decodeSettlement(tx, target, validator);
  const offset = bytes.indexOf(messageBytes);
  assert.ok(offset >= 0);
  bytes[offset + messageBytes.length - 2] ^= 1;
  const corrupt = { ...tx, bytes: bytes.toString('base64') };
  // The message still parses with the same accounts, but the contents changed.
  assert.doesNotThrow(() => decodeSettlement(corrupt, target, validator));
  assert.throws(() => checkSettlement(corrupt, target, validator));
});
