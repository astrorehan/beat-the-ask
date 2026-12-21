import { test } from 'node:test';
import assert from 'node:assert/strict';
import bs58 from 'bs58';
import { Transaction } from '@solana/web3.js';
import { AccountLayout } from '@solana/spl-token';
import { compareTokenMove, transferRows } from '../scripts/devnet/history.mjs';
import { followToken } from '../scripts/custody.mjs';
import { devnetEdition, samples } from '../shared/samples.js';
import { openEdition } from '../web/edition.js';
import proof from '../assets/devnet-proof.json' with { type: 'json' };
import trail from '../assets/devnet-ownership.json' with { type: 'json' };

test('same mint on devnet, two sales, one performance and all six public Explorer targets', async () => {
  assert.deepEqual(devnetEdition(proof), trail.edition);
  const { report, resale } = await followToken(trail, { operator: samples.devnet.operator });
  const { movement } = samples.devnet;
  assert.equal(report.mint, proof.recording.sale.payload.mint);
  assert.equal(report.midiSha256, 'e89c31bbee8607c3f57dd0f66a18b1b93d3b1682da7dad476aff9b06e2591766');
  assert.deepEqual(
    report.steps.map((s) => s.baseSignature),
    [proof.recording.sale.payload.settlement.observedBase.signature, ...Object.values(movement)],
  );
  const rows = transferRows(trail);
  assert.equal(rows.base.length, 7);
  assert.equal(rows.rollup.length, 5);
  assert.equal(
    rows.rollup.reduce((n, r) => n + r.networkFee, 0),
    0,
  );
  const checked = await openEdition(resale);
  assert.equal(checked.story.quote.total, 8600);
  assert.equal(checked.r.sale.price, 12000);
  assert.equal(checked.r.sale.seller, report.helper);
  assert.equal(checked.r.owner, report.buyer);
  assert.equal(checked.inputs, 64);
  assert.equal(checked.baseCommits, 4);
  const other = structuredClone(resale);
  other.links.latest = other.links.backing;
  await assert.rejects(openEdition(other));
  const fake = structuredClone(trail);
  fake.transfers[0] = fake.transfers[1];
  await assert.rejects(followToken(fake));
});

test('a release must precede the transfer and the renewed delegation must precede the two resale commits', () => {
  for (const mutation of [
    (t) => {
      t[0].release.observedBase.slot = t[0].transaction.slot + 1;
    },
    (t) => {
      t[2].recordDelegation.slot = t[4].settlement.observedBase.slot + 1;
    },
    (t) => {
      t[4].transaction.slot = t[0].release.slot - 1;
    },
    (t) => {
      t[4].settlement.signature = t[0].release.signature;
    },
    (t) => {
      t[4].transaction.target = 'base';
    },
  ]) {
    const fake = structuredClone(trail);
    mutation(fake.transfers.map((t) => t.payload));
    assert.throws(() => transferRows(fake));
  }
});

test('wallet proof compares actual instruction bytes, token accounts and both sides of each balance change', () => {
  for (const { payload: p } of trail.transfers.slice(0, 3)) {
    const tx = Transaction.from(Buffer.from(p.transaction.bytes, 'base64'));
    const message = tx.compileMessage();
    const balances = (rows) =>
      rows
        .slice(p.action === 'sendToken' ? 2 : 1)
        .filter((x) => !x.absent)
        .map((row) => {
          const account = AccountLayout.decode(Buffer.from(row.data, 'base64'));
          return {
            accountIndex: message.accountKeys.findIndex((k) => k.toBase58() === row.key),
            owner: account.owner.toBase58(),
            mint: p.mint,
            uiTokenAmount: { decimals: 0, amount: String(account.amount) },
          };
        });
    const meta = {
      err: null,
      preTokenBalances: balances(p.snapshot.auxBefore),
      postTokenBalances: balances(p.snapshot.auxAfter),
    };
    const observed = {
      slot: p.transaction.slot,
      transaction: { message, signatures: tx.signatures.map((s) => bs58.encode(s.signature)) },
      meta,
    };
    compareTokenMove(observed, p);
    for (const mutation of [
      (m) => m.postTokenBalances.pop(),
      (m) => (m.postTokenBalances[0].uiTokenAmount.amount = '2'),
      (m) => (m.preTokenBalances[0].owner = p.operator),
      (m) => (m.preTokenBalances[0].mint = p.market),
      (m) => (m.err = 'failed'),
    ]) {
      const changed = structuredClone(meta);
      mutation(changed);
      assert.throws(() => compareTokenMove({ ...observed, meta: changed }, p));
    }
    assert.throws(() => compareTokenMove({ ...observed, slot: observed.slot - 1 }, p));
    message.recentBlockhash = p.mint;
    assert.throws(() => compareTokenMove(observed, p), /instruction bytes/);
  }
});
