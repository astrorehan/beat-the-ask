// Verify continued ownership without reinterpreting the first buy as a
// resale. Solana records the SPL balance changes. The ER records the new
// listing and price. Each ledger has its own, incomparable slot clock.
import assert from 'node:assert/strict';
import { PublicKey } from '@solana/web3.js';
import { AccountLayout, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { devnetEdition } from '../../shared/samples.js';
import { tokenAddress } from '../../shared/consent.js';
import { followToken } from '../custody.mjs';
import { settlementAt, checkSettlement } from '../../server/rpc/settlement.mjs';
import { ensure } from './target.mjs';

export function transferRows(packet) {
  const [out, send, back, list, buy] = packet.transfers.map((e) => e.payload);
  const base = [
    out.release.observedBase,
    out.transaction,
    send.transaction,
    back.transaction,
    back.recordDelegation,
    list.settlement.observedBase,
    buy.settlement.observedBase,
  ];
  const rollup = [out.release, list.transaction, list.settlement, buy.transaction, buy.settlement];
  const original = packet.edition.receipts.find(
    (e) => e.signature === packet.edition.links.lead,
  ).payload;
  for (const [rows, prev] of [
    [base, original.settlement.observedBase],
    [rollup, original.settlement],
  ]) {
    let prior = prev.slot;
    const unique = new Set([prev.signature]);
    for (const row of rows) {
      ensure(
        Number.isSafeInteger(row.slot) &&
          row.slot >= prior &&
          row.signature &&
          !unique.has(row.signature),
        'Repeated or out-of-order custody transaction.',
      );
      unique.add(row.signature);
      prior = row.slot;
    }
  }
  ensure(
    rollup.every((t) => t.target === 'ephemeral'),
    'Expected rollup transitions.',
  );
  return { base, rollup };
}

// For each changed account, the signed balance after the transfer must
// equal the successful transaction's actual postTokenBalances entry.
export function compareTokenMove(observed, p) {
  const { meta, transaction, slot } = observed ?? {};
  const signed = p.transaction;
  ensure(
    signed.target === 'base' &&
      slot === signed.slot &&
      meta &&
      meta.err === null &&
      transaction.signatures[0] === signed.signature,
    'Missing token transfer at the expected slot.',
  );
  const message = transaction.message;
  const keys = message.getAccountKeys({ accountKeysFromLookups: meta.loadedAddresses });
  const count = transaction.signatures.length;
  const bytes = Buffer.from(signed.bytes, 'base64');
  ensure(
    bytes[0] === count && Buffer.from(message.serialize()).equals(bytes.subarray(1 + 64 * count)),
    'Different token instruction bytes.',
  );
  for (const [rows, balances] of [
    [p.snapshot.auxBefore, meta.preTokenBalances],
    [p.snapshot.auxAfter, meta.postTokenBalances],
  ]) {
    const moved = rows.slice(p.action === 'sendToken' ? 2 : 1);
    for (const row of moved) {
      const value = balances.find((t) => keys.get(t.accountIndex)?.toBase58() === row.key);
      if (row.absent) {
        ensure(!value, 'New wallet already had a token balance.');
        continue;
      }
      const token = AccountLayout.decode(Buffer.from(row.data, 'base64'));
      ensure(
        value?.mint === p.mint &&
          value.owner === token.owner.toBase58() &&
          value.uiTokenAmount.decimals === 0 &&
          value.uiTokenAmount.amount === String(token.amount),
        'Published wallet balance differs from the signed record.',
      );
    }
  }
}
export async function verifyContinuation({ rpc, cluster, validator, recording, operator }, packet) {
  assert.deepEqual(
    packet.edition,
    devnetEdition({ format: 'bta.integration.v1', cluster, operator, validator, recording }),
  );
  const { report } = await followToken(packet, { operator });
  const { base, rollup } = transferRows(packet);
  const [out, send, back, list, buy] = packet.transfers.map((e) => e.payload);
  const { market, record } = out;
  for (const [row, accounts, release] of [
    [base[0], [record], true],
    [base[5], [record], false],
    [base[6], [market, record], false],
  ]) {
    const observed = await settlementAt(rpc, row.signature);
    assert.deepEqual(observed, row, 'Validator commit differs from Solana history.');
    checkSettlement(observed, accounts, validator, release);
  }
  for (const p of [out, send, back]) {
    const observed = await rpc.getTransaction(p.transaction.signature, {
      commitment: 'finalized',
      maxSupportedTransactionVersion: 0,
    });
    compareTokenMove(observed, p);
  }
  const accounts = [report.buyer, report.helper].map(
    (w) => new PublicKey(tokenAddress(w, report.mint)),
  );
  const wallets = await rpc.getMultipleAccountsInfo(accounts, 'finalized');
  for (const [i, wallet] of wallets.entries()) {
    const expected = [send, back][i].snapshot.auxAfter[2];
    ensure(
      wallet?.owner.equals(TOKEN_PROGRAM_ID) && wallet.data.toString('base64') === expected.data,
      'Unexpected current wallet balance.',
    );
  }
  ensure(
    list.recordDelegation.signature === base[4].signature &&
      buy.recordDelegation.signature === base[4].signature,
    'Expected the same renewed record delegation.',
  );
  return { base, rollup, report, latest: buy.snapshot };
}
