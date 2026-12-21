import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparisonPcm, RATE, PASS, ON_BEAT } from '../showroom/timing.js';
import { BEAT } from '../shared/rules.js';

test('the timing comparison places two knocks against the third click on one sample clock', () => {
  const ms = (n) => Math.round((n * RATE) / 1000);
  const baseline = comparisonPcm(0, 0);
  const samples = comparisonPcm(166, -45);
  assert.equal(samples.length, ms(2 * PASS));
  const changes = [];
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] !== baseline[i]) changes.push(i);
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  assert.ok(peak > 0.25 && peak < 1);
  const changedAt = changes.map((i) => i / ms(1));
  assert.equal(changedAt.filter((t) => t < ON_BEAT).length, 0);
  assert.equal(
    changes.find((i) => i > ms(ON_BEAT + 166)),
    ms(ON_BEAT + 166) + 1,
  );
  assert.equal(
    changes.find((i) => i > ms(PASS)),
    ms(PASS + ON_BEAT - 45) + 1,
  );
  for (const sequence of [0, PASS]) {
    for (const n of [0, 1, 2]) {
      const at = ms(sequence + ON_BEAT - n * BEAT);
      assert.ok(samples.slice(at, at + ms(5)).some((v) => v > 0.13));
    }
  }
  for (const bad of [Infinity, -251, 251, null, '0', 1.2])
    assert.throws(() => comparisonPcm(1, bad), /Invalid timing/);
});
