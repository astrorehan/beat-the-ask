// A scripted transfer on a local validator pair or devnet. The program
// runs again on every receipt. The comparison below spans the boundaries
// between receipts, including the side accounts of the SPL instructions.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { AccountLayout, MintLayout } from '@solana/spl-token';
import { SPL, from64, tokenAddress } from '../shared/consent.js';
import { decodeRecord } from '../shared/accounts.js';
import { credits } from '../shared/rules.js';
import { samples } from '../shared/samples.js';
import { soundData } from '../audio/score.js';
import { midiBytes } from '../audio/midi.js';
import { verifyReceipt } from '../server/verify.mjs';
import { checkReceipt } from '../web/check-receipt.js';
import { openEdition, sameEdition } from '../web/edition.js';
import { saleAudit } from '../web/sale-audit.js';

const actions = ['withdrawToken', 'sendToken', 'depositToken', 'list', 'buy'];
function amounts(rows, mint, owners, expected, previous) {
  assert.equal(rows.length, owners.length + 1);
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const read = (key) => {
    const row = byKey.get(key);
    assert.ok(row, 'Missing token account');
    if (row.absent) return null;
    assert.equal(row.owner, SPL);
    assert.ok(!row.executable);
    return Buffer.from(row.data, 'base64');
  };
  const bytes = read(mint);
  assert.equal(bytes.length, MintLayout.span);
  const unit = MintLayout.decode(bytes);
  assert.ok(unit.isInitialized && unit.supply === 1n && !unit.decimals);
  assert.ok(!unit.mintAuthorityOption && !unit.freezeAuthorityOption);
  const units = owners.map((who) => {
    const data = read(tokenAddress(who, mint));
    if (!data) return 0;
    assert.equal(data.length, AccountLayout.span);
    const token = AccountLayout.decode(data);
    assert.equal(token.mint.toBase58(), mint);
    assert.equal(token.owner.toBase58(), who);
    assert.equal(token.state, 1);
    assert.ok(!token.delegateOption && !token.isNativeOption && !token.closeAuthorityOption);
    return Number(token.amount);
  });
  assert.deepEqual(units, expected);
  for (const row of rows) {
    const last = previous.get(row.key);
    if (last) assert.deepEqual(row, last, 'Token snapshots must join without an intervening change');
  }
}

const digest = (record) =>
  createHash('sha256')
    .update(midiBytes(soundData(record, 'b'), record))
    .digest('hex');

export async function followToken(packet, { operator, initial } = {}) {
  const { edition, format, transfers } = packet;
  assert.equal(format, 'bta.custody.v1');
  const { source, links } = edition;
  if (source.cluster === 'devnet') {
    assert.equal(source.operator, samples.devnet.operator);
    assert.equal(links.lead, samples.devnet.sale);
    assert.deepEqual(
      transfers.map((t) => t.signature),
      samples.devnet.custody,
    );
  } else assert.equal(source.cluster, 'local-rpc');
  assert.equal(links.latest, links.lead);
  if (operator) assert.equal(source.operator, operator);
  if (source.operator === samples.custody.operator) {
    assert.equal(links.lead, samples.custody.sale);
    assert.equal(transfers.at(-1).signature, samples.custody.resale);
  }
  assert.equal(transfers.length, actions.length);
  assert.deepEqual(
    transfers.map((x) => x.payload.action),
    actions,
  );
  const checked = initial || (await openEdition(edition, operator));
  const original = saleAudit(checked, links);
  const first = checked.r,
    { buyer, helper } = first.sale;
  const { mint, custody } = first;
  const sale = checked.verified.get(links.lead);
  assert.ok(first.trades === 1 && first.owner === buyer && !first.external);
  assert.equal(sale.p.operator, source.operator);
  const midi = digest(first);
  const measures = (receipt) => verifyReceipt(receipt, source.operator).transactionsReplayed;
  // The aggregate report has already verified and replayed the purchases.
  if (!initial)
    assert.equal(
      edition.receipts.reduce((total, entry) => total + measures(entry), 0),
      72,
    );
  const signatures = new Set([sale.p.transaction.signature]);
  let replayed = 0,
    checks = 0,
    commits = 0;
  const steps = [];
  const push = (p, holder, claim, amount) => {
    const { signature, slot, target } = p.transaction;
    steps.push({
      action: p.action,
      holder,
      claim,
      amount,
      slot,
      target,
      signature,
      baseSignature: p.settlement?.observedBase.signature ?? (target === 'base' ? signature : null),
      baseSlot: p.settlement?.observedBase.slot ?? (target === 'base' ? slot : null),
    });
  };
  push(sale.p, 'escrow', 'buyer', original.paid);
  const moves = [
    [[buyer], [1, 0], [0, 1], 'buyer'],
    [[buyer, helper], [0, 1, 0], [0, 0, 1], 'helper'],
    [[helper], [0, 1], [1, 0], 'escrow'],
  ];
  const last = new Map();
  let prior = sale.p;
  for (const [i, receipt] of transfers.entries()) {
    const p = receipt.payload,
      s = p.snapshot;
    assert.equal(p.mint, mint);
    assert.equal(p.preparation.signature, sale.p.preparation.signature);
    assert.equal(p.actor, [buyer, buyer, helper, helper, buyer][i]);
    assert.equal(s.recordBefore, prior.snapshot.recordAfter, 'Record history is discontinuous');
    assert.equal(s.marketBefore, prior.snapshot.marketAfter, 'Market history is discontinuous');
    assert.ok(!signatures.has(p.transaction.signature));
    signatures.add(p.transaction.signature);
    const check = await checkReceipt(receipt, source, receipt.signature);
    checks += check.signatures;
    commits += check.baseCommits;
    replayed += measures(receipt);
    const r = decodeRecord(from64(s.recordAfter));
    assert.ok(sameEdition(r, first) && r.custody === custody);
    assert.deepEqual(r.lead, first.lead);
    assert.deepEqual(r.backing, first.backing);
    assert.equal(digest(r), midi);
    assert.equal(r.external, i < 2);
    assert.equal(r.owner, [buyer, buyer, helper, helper, buyer][i]);
    assert.equal(r.trades, i === 4 ? 2 : 1);
    if (i < 4) assert.equal(s.marketBefore, s.marketAfter);
    if (i < 3) {
      const [wallets, before, after, holder] = moves[i];
      const owners = [p.record, ...wallets];
      amounts(s.auxBefore, mint, owners, before, last);
      amounts(s.auxAfter, mint, owners, after, new Map());
      assert.equal(s.auxBefore[0].data, s.auxAfter[0].data);
      for (const row of s.auxAfter) last.set(row.key, row);
      push(p, holder, r.external ? null : 'helper', null);
    } else if (i === 3) {
      assert.ok(r.ask > 0 && r.minimum > 0 && r.ask > r.minimum);
      push(p, 'escrow', 'helper', r.ask);
    } else {
      assert.ok(!check.sale.played && !r.sale.assistance && !r.sale.reward);
      assert.equal(r.sale.buyer, buyer);
      assert.equal(r.sale.seller, helper);
      assert.equal(r.sale.price, steps.at(-1).amount);
      push(p, 'escrow', 'buyer', r.sale.price);
    }
    prior = p;
  }
  const latest = transfers.at(-1);
  const resale = {
    ...edition,
    links: { ...links, latest: latest.signature },
    receipts: [...edition.receipts, latest],
  };
  // The extended player shows the duet's own offer and the new owner's
  // separate purchase. There is just one pair of signed performances.
  const carried = await openEdition(resale, source.operator);
  assert.equal(digest(carried.r), midi);
  assert.equal(carried.story.sale.price, original.paid);
  return {
    resale,
    report: {
      mint,
      cluster: source.cluster,
      buyer,
      helper,
      escrow: custody,
      supply: 1,
      midiSha256: midi,
      signatureChecks: checks,
      sbfTransactions: replayed,
      commits,
      steps,
    },
  };
}
export function printCustody(report) {
  const origin = report.cluster === 'devnet' ? 'Solana devnet' : 'Local validator';
  console.log('\n' + origin + ' transfer · one SPL unit · ' + report.mint);
  console.log('Action         Token holder   Record claim  Base slot   Price');
  for (const step of report.steps)
    console.log(
      step.action.padEnd(15) +
        step.holder.padEnd(15) +
        (step.claim ?? 'external').padEnd(14) +
        String(step.baseSlot).padEnd(12) +
        (step.amount ? credits(step.amount) + ' cr' : ''),
    );
  console.log('Both parts retained · Side B MIDI SHA-256 ' + report.midiSha256);
  console.log(
    'After the first sale · ' +
      report.signatureChecks +
      ' more signature checks · ' +
      report.sbfTransactions +
      ' more SBF replays.',
  );
}
