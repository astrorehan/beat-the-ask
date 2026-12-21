import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FrameBudget, recordTiming, diagnosticPanel } from '../web/performance.js';
import { tapDuration, turnTimings } from '../shared/metrics.js';
import proof from '../assets/devnet-proof.json' with { type: 'json' };

test('the local VM and operator confirmation use distinct clocks and complete tap sets', () => {
  const vm = {
    cluster: 'local',
    label: 'tap',
    target: 'ephemeral',
    signature: 'one',
    runtimeMs: 0.236,
    signedMs: 4,
    rpcMs: 200,
  };
  const another = { ...vm, signature: 'two', runtimeMs: 0.239 };
  assert.equal(tapDuration('local', vm), 0.236);
  assert.equal(tapDuration('devnet', vm), null);
  assert.deepEqual(turnTimings('local', [vm, another], 2), {
    vm: true,
    count: 2,
    median: 0.238,
    p95: 0.239,
    worst: 0.239,
    confirmedWithinBeat: null,
  });
  for (const bad of [
    { runtimeMs: undefined },
    { runtimeMs: -1 },
    { runtimeMs: NaN },
    { runtimeMs: Infinity },
    { runtimeMs: '0.1' },
    { signature: 'one' },
    { label: 'start' },
    { target: 'base' },
    { cluster: 'devnet' },
  ])
    assert.equal(turnTimings('local', [vm, { ...another, ...bad }], 2), null);
  assert.equal(turnTimings('local', [vm], 2), null);
  assert.equal(turnTimings('local', [], 0), null);
  const rpc = { ...vm, cluster: 'local-rpc', rpcMs: 500 };
  assert.equal(tapDuration('local-rpc', { ...rpc, rpcMs: undefined }), null);
  assert.equal(turnTimings('local-rpc', [rpc], 1).confirmedWithinBeat, 0);
  const { pass, sale } = proof.recording;
  const all = [...pass.payload.taps, ...sale.payload.taps];
  assert.deepEqual(turnTimings('devnet', all, 64), {
    vm: false,
    count: 64,
    median: 36.93,
    p95: 99.16,
    worst: 308.78,
    confirmedWithinBeat: 64,
  });
});

test('adaptive rendering ignores isolated stalls, latches once on sustained pressure and measures only local delays', () => {
  const b = new FrameBudget();
  assert.equal(diagnosticPanel(), '');
  let t = 100;
  b.frame(t);
  for (let i = 0; i < 12; i++) assert.equal(b.frame((t += i === 2 ? 108 : 17)), false);
  assert.equal(b.frame((t += 1800)), false);
  for (let i = 0; i < 12; i++) assert.equal(b.frame((t += i < 5 ? 45 : 16)), i === 11);
  assert.equal(b.frame(t + 42), false);
  b.input(140, 150);
  b.input(120, 139);
  b.input(0, 103);
  b.input(1800, 150);
  b.drift.push(12.4, 30.8);
  assert.deepEqual(b.report(), { lite: true, queue: 19, audio: 31 });
  recordTiming(b);
  assert.match(diagnosticPanel(), /Light graphics.*19 ms.*31 ms/s);
  assert.equal(new FrameBudget().lite, false);
});
