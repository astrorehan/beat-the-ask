import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evidenceReport } from '../scripts/evidence.mjs';
import { openEdition } from '../web/edition.js';
import { saleAudit } from '../web/sale-audit.js';
import { latencyStats } from '../shared/metrics.js';
import { devnetEdition } from '../shared/samples.js';
import proof from '../assets/devnet-proof.json' with { type: 'json' };

test('tap latency uses both central observations, nearest-rank p95 and the true maximum', () => {
  assert.deepEqual(latencyStats([36.97, 36.88]), {
    count: 2,
    median: 36.93,
    p95: 36.97,
    worst: 36.97,
  });
  assert.deepEqual(latencyStats(Array.from({ length: 20 }, (_, n) => 20 - n)), {
    count: 20,
    median: 10.5,
    p95: 19,
    worst: 20,
  });
  assert.deepEqual(latencyStats([7]), { count: 1, median: 7, p95: 7, worst: 7 });
  for (const bad of [[], null, [null], [NaN], [-1], [Infinity], ['32'], [1, , 3]])
    assert.throws(() => latencyStats(bad));
  for (const scale of [0, -1, 0.1, NaN, Infinity, '100'])
    assert.throws(() => latencyStats([1], scale));
});

test('six signed duet sales reconcile across 432 replays, followed by a transfer and one direct resale', async () => {
  const report = await evidenceReport();
  const { recordings, totals, changedGrade } = report;
  assert.deepEqual(totals, {
    duetSales: 6,
    devnetSales: 1,
    uniqueMints: 6,
    uniqueTaps: 384,
    signatureChecks: 948,
    sbfTransactions: 432,
  });
  assert.deepEqual(changedGrade, {
    role: 'finish',
    beat: 16,
    lane: 'K',
    offsets: [166, -45],
    grades: [1, 2],
    buyerSavings: 25,
  });
  assert.equal(report.livePress.signatureChecks, 8);
  assert.equal(report.livePress.title, 'Daybreak');
  assert.equal(report.livePress.prices.length, 32);
  assert.equal(report.livePress.cluster, 'local');
  const pub = recordings[0];
  assert.deepEqual(pub.timings, { count: 64, median: 36.93, p95: 99.16, worst: 308.78 });
  assert.equal(pub.confirmedWithinBeat, 64);
  assert.equal(pub.feesLamports, 0);
  assert.deepEqual(
    [pub.slowest.turn, pub.slowest.beat, pub.slowest.points, pub.slowest.offset],
    ['pass', 22, 2, 15],
  );
  assert.deepEqual(
    pub.changes.map((x) => [x.role, x.before, x.after, x.delta]),
    [
      ['buyer', 38400, 29800, -8600],
      ['seller', 10000, 18500, 8500],
      ['helper', 38400, 38500, 100],
    ],
  );
  assert.equal(pub.deposited, 86800);
  assert.deepEqual(pub.trades, [0, 1]);
  assert.ok(recordings.slice(1).every((x) => x.cluster === 'local-rpc'));
  assert.deepEqual(
    recordings.map((x) => x.paid),
    [8600, 8625, 8600, 8600, 8669, 8600],
  );
  const route = report.custody;
  assert.equal(route.mint, recordings.at(-1).mint);
  assert.equal(route.supply, 1);
  assert.equal(route.signatureChecks, 41);
  assert.equal(route.sbfTransactions, 10);
  assert.equal(route.commits, 3);
  assert.equal(route.midiSha256, '3efca70cc02708036bc2ed51210c59f7fc8cd1455986e6ec09fd04b874f6706b');
  assert.deepEqual(
    route.steps.map((s) => s.holder),
    ['escrow', 'buyer', 'helper', 'escrow', 'escrow', 'escrow'],
  );
  assert.deepEqual(
    route.steps.map((s) => s.claim),
    ['buyer', null, null, 'helper', 'helper', 'buyer'],
  );
  assert.deepEqual(
    route.steps.map((s) => s.amount),
    [8600, null, null, null, 12000, 12000],
  );
});

test('a missing or repeated measurement cannot produce a more flattering report', async () => {
  const edition = devnetEdition(proof);
  const original = await openEdition(edition);
  for (const change of [
    (r) => r.check.beats.splice(21, 1),
    (r) => {
      r.check.beats[21].proof = r.check.beats[20].proof;
    },
    (r) => {
      r.check.beats[21].proof.rpcMs = 1;
    },
    (r) => {
      r.p.taps[21].target = 'base';
    },
    (r) => {
      r.p.taps[21].networkFee = -1;
    },
    (r) => {
      r.after.owner = 'elsewhere';
    },
  ]) {
    const data = structuredClone(original);
    change(data.verified.get(edition.links.backing));
    assert.throws(() => saleAudit(data, edition.links));
  }
  const fake = structuredClone(edition);
  fake.receipts.find((x) => x.signature === edition.links.backing).payload.taps[21].rpcMs = 1;
  await assert.rejects(openEdition(fake));
});
