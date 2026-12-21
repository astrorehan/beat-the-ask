// A local microbenchmark, separate from the real-time browser tests.
// 8 players × 32 signed moves. Logical time advances one beat per group.
// Report actual wall time including SBF, signature checks and disk flushes.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { customer, fakeClock } from '../tests/customer.mjs';
import { Shop } from '../server/shop.mjs';
import { Storage } from '../server/storage.mjs';
import { latencyStats } from '../shared/metrics.js';
import { BEAT } from '../shared/rules.js';

function stats(label, times) {
  const { count, median, p95, worst } = latencyStats(times);
  console.log(
    `${label}   n=${count}  median ${median.toFixed(2)} ms  p95 ${p95.toFixed(2)} ms  max ${worst.toFixed(2)} ms`,
  );
}
const clock = fakeClock();
const dir = mkdtempSync(join(tmpdir(), 'bta-benchmark-'));
try {
  const open = () => new Shop({ storage: new Storage(dir), now: () => clock.ms });
  const shop = open();
  const tracks = shop.state().records.map(({ serial }) => {
    const guest = customer(shop);
    guest.act('join');
    const { record } = guest.act('start', {}, serial);
    return { record, inputs: record.lanes.map((_, i) => guest.tap(record, i)) };
  });
  const groups = [],
    inputs = [];
  for (let i = 0; i < 32; i++) {
    clock.ms = tracks[0].record.run.startsAt + i * BEAT;
    const first = performance.now();
    for (const track of tracks) {
      const start = performance.now();
      shop.tap(track.inputs[i]);
      inputs.push(performance.now() - start);
    }
    groups.push(performance.now() - first);
  }
  const next = open();
  for (const record of next.state().records) {
    assert.equal(record.run.points, 64);
    assert.equal(record.tapCount, 32);
  }
  assert.deepEqual(next.state().records, shop.state().records);
  assert.ok(next.audit());
  console.log('MagicSVM + local disk. Excludes the browser and network.');
  stats('Single input', inputs);
  stats('Eight inputs', groups);
  console.log('All ' + inputs.length + ' signed inputs survived a restart.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
