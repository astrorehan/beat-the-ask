// Read-only. No RPC, filesystem discovery, clock, credentials or store.
// All inputs are shipped recordings under assets/.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { devnetEdition, samples, daybreak, isDaybreak } from '../shared/samples.js';
import { BEAT, credits } from '../shared/rules.js';
import { verifyReceipt } from '../server/verify.mjs';
import { openEdition } from '../web/edition.js';
import { saleAudit } from '../web/sale-audit.js';
import { comparePair } from '../web/comparison.js';
import { recordings } from './compare.mjs';
import { followToken, printCustody } from './custody.mjs';

const asset = (name) => JSON.parse(readFileSync(new URL('../assets/' + name, import.meta.url)));
const label = {
  devnet: 'Devnet Asia',
  first: 'Local first',
  second: 'Local final',
  rehearsal: 'Local browser',
  recovered: 'Local recovery',
  custody: 'Local transfer',
};

export async function evidenceReport() {
  const local = recordings();
  const comparison = await comparePair(local);
  const ownership = asset('ownership.json');
  let custody, devnetCustody;
  const sets = {
    devnet: devnetEdition(asset('devnet-proof.json')),
    first: JSON.parse(local.first),
    second: JSON.parse(local.second),
    rehearsal: asset('duet-verifikasi.json'),
    recovered: asset('confirmed-sale.json'),
    custody: ownership.edition,
  };
  const signatures = new Set(),
    mints = new Set();
  const results = [];
  for (const [name, edition] of Object.entries(sets)) {
    const pin = samples[name];
    assert.equal(edition.links.lead, pin.sale);
    assert.equal(edition.links.latest, pin.sale);
    assert.equal(edition.source.cluster, name === 'devnet' ? 'devnet' : 'local-rpc');
    const verified = await openEdition(edition, pin.operator);
    const traces = edition.receipts.map((receipt) => verifyReceipt(receipt, pin.operator));
    const check = saleAudit(verified, edition.links);
    if (name === 'devnet') {
      const packet = asset('devnet-ownership.json');
      assert.deepEqual(packet.edition, edition);
      devnetCustody = (await followToken(packet, { initial: verified })).report;
    }
    if (name === 'custody') custody = (await followToken(ownership, { initial: verified })).report;
    assert.ok(!mints.has(check.mint));
    mints.add(check.mint);
    for (const hit of check.rows) {
      assert.ok(!signatures.has(hit.transaction), 'A tap appears in multiple recordings.');
      signatures.add(hit.transaction);
    }
    const executed = traces.reduce((total, row) => total + row.transactionsReplayed, 0);
    assert.equal(executed, 72);
    assert.equal(verified.baseCommits, 3);
    assert.equal(verified.inputs, check.timings.count);
    assert.equal(traces.find((row) => row.action === 'buy').payment, check.paid);
    results.push({
      name,
      cluster: edition.source.cluster,
      operator: pin.operator,
      time: new Date(verified.r.sale.when).toISOString(),
      signatureChecks: verified.signatures,
      sbfTransactions: executed,
      commits: verified.baseCommits,
      ...check,
    });
  }
  const { role, first, second } = comparison.change;
  // Count this separately. Daybreak is a live-feed pressing with no sale
  // and no scored inputs. A receipt cannot establish a socket interruption.
  const capture = asset('daybreak.json');
  assert.ok(isDaybreak(capture));
  const { r, inputs, signatures: pressChecks } = await openEdition(capture, daybreak.operator);
  assert.equal(capture.receipts.length, 1);
  const live = verifyReceipt(capture.receipts[0], daybreak.operator);
  assert.equal(live.action, 'press');
  assert.equal(r.source, 2);
  assert.equal(r.asset, 2);
  assert.equal(inputs, 0);
  assert.equal(r.trades, 0);
  assert.ok(!mints.has(r.mint));
  assert.equal(r.intervals[0], 0);
  const gaps = r.intervals.slice(1).map((t, i) => t - r.intervals[i]);
  assert.ok(gaps.every((gap) => gap >= 200 && gap <= 800));
  return {
    format: 'bta.evidence.v1',
    source: 'offline signed snapshots',
    units: 'hundredths of a test credit',
    timing: 'operator signing through confirmed rollup RPC response, milliseconds',
    beatMs: BEAT,
    recordings: results,
    totals: {
      duetSales: results.length,
      devnetSales: 1,
      uniqueMints: mints.size,
      uniqueTaps: signatures.size,
      signatureChecks: results.reduce((s, x) => s + x.signatureChecks, 0),
      sbfTransactions: results.reduce((s, x) => s + x.sbfTransactions, 0),
    },
    custody,
    devnetCustody,
    livePress: {
      title: r.title,
      cluster: capture.source.cluster,
      mint: r.mint,
      signatureChecks: pressChecks,
      sbfTransactions: live.transactionsReplayed,
      first: new Date(r.firstMs).toISOString(),
      last: new Date(r.firstMs + r.intervals.at(-1)).toISOString(),
      maxIntervalMs: Math.max(...gaps),
      prices: r.prices,
      lanes: r.lanes,
      scale: 100000000,
    },
    changedGrade: {
      role,
      beat: first.beat,
      lane: first.lane,
      offsets: [first.offset, second.offset],
      grades: [first.points, second.points],
      buyerSavings: comparison.first.story.quote.total - comparison.second.story.quote.total,
    },
  };
}

function output(report) {
  const { totals, recordings, changedGrade } = report;
  const pub = recordings[0];
  console.log('Beat the Ask · verified from six signed Afterglow duets');
  console.log('One scripted devnet duet and five local duets. Two subsequent direct resales.');
  console.log(
    'Operator signing to confirmed rollup response in ms. No browser or Solana finality time.\n',
  );
  console.log('Session          Taps     Median      P95       Max      Paid    Replay');
  for (const x of recordings) {
    const { count, median, p95, worst } = x.timings;
    console.log(
      label[x.name].padEnd(16) +
        String(count).padStart(5) +
        [median, p95, worst].map((t, i) => t.toFixed(2).padStart(i ? 9 : 11)).join('') +
        credits(x.paid).padStart(10) +
        String(x.sbfTransactions).padStart(10),
    );
  }
  const { slowest } = pub;
  console.log('\nDevnet · ' + pub.time + ' · ' + pub.mint);
  console.log(
    pub.confirmedWithinBeat +
      '/' +
      pub.timings.count +
      ' operator timings < ' +
      BEAT +
      ' ms · ' +
      pub.feesLamports +
      ' lamports in recorded tap fees.',
  );
  console.log(
    'Longest response · ' +
      (slowest.turn === 'pass' ? 'helper' : 'buyer') +
      ' beat ' +
      slowest.beat +
      ', ' +
      slowest.lane +
      ', offset ' +
      slowest.offset +
      ' ms, ' +
      slowest.points +
      '/2 points, ' +
      slowest.rpcMs +
      ' ms to confirm.',
  );
  console.log('Rollup slot ' + slowest.slot + ' · ' + slowest.transaction);
  console.log(
    'Ask ' +
      credits(pub.ask) +
      ' → shared ' +
      credits(pub.passed) +
      ' → paid ' +
      credits(pub.paid) +
      ' cr. With the same buyer notes alone, ' +
      credits(pub.solo) +
      ' cr.',
  );
  for (const x of pub.changes)
    console.log(
      x.role.padEnd(9) +
        credits(x.before) +
        ' → ' +
        credits(x.after) +
        ' cr   (' +
        (x.delta >= 0 ? '+' : '') +
        credits(x.delta) +
        ')',
    );
  console.log(
    'Deposits and balances reconcile at ' +
      credits(pub.deposited) +
      ' cr after the first sale. Buyer owns the claim.',
  );
  console.log(
    '\nLocal comparison · helper ' +
      changedGrade.lane +
      ' on beat ' +
      changedGrade.beat +
      ' was the only grade change. Buyer saved ' +
      credits(changedGrade.buyerSavings) +
      ' cr.',
  );
  console.log(
    totals.uniqueMints +
      ' distinct mints · ' +
      totals.uniqueTaps +
      ' distinct signed taps · ' +
      totals.signatureChecks +
      ' signature checks · ' +
      totals.sbfTransactions +
      ' SBF transactions replayed.',
  );
  printCustody(report.devnetCustody);
  printCustody(report.custody);
  const live = report.livePress;
  console.log(
    '\nSeparate local pressing · ' +
      live.title +
      ' · ' +
      live.prices.length +
      ' SOL/USD quotes · ' +
      live.signatureChecks +
      ' signature checks · no sale.',
  );
  console.log(live.first + ' to ' + live.last + ' · longest interval ' + live.maxIntervalMs + ' ms.');
  console.log(
    'Source order ' + live.lanes.map((lane) => 'DFJK'[lane]).join('') + ' · replayed with local SBF.',
  );
  console.log(
    'The receipts attest to the resulting state. Reproduce the connection cuts with npm run test:lost-sale and npm run test:feed-break.',
  );
  console.log(
    'Receipts report operator timings. To check current public accounts and history use npm run devnet:verify.',
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert.ok(
    !args.length || (args.length === 1 && args[0] === '--json'),
    'Use npm run evidence or npm run evidence -- --json.',
  );
  const report = await evidenceReport();
  if (args[0] === '--json') console.log(JSON.stringify(report, null, 2));
  else output(report);
}
