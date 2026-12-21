import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROGRAM } from '../server/instructions.mjs';
import { RuleError } from '../server/codec.mjs';
import { MEMO } from '../server/runtime.mjs';
import { tapRejection } from '../server/rpc/runtime.mjs';

const tx = { instructions: [{}, { programId: PROGRAM }] };

test('ER tap refusals with no logs match the compiled program error names', () => {
  const rust = readFileSync(new URL('../program/src/errors.rs', import.meta.url), 'utf8');
  const faults = [...rust.matchAll(/#\[msg\("([^"]+)"\)\]\s+(\w+),/g)];
  for (const code of ['Timing', 'Attempt', 'Expired', 'Clock']) {
    const i = faults.findIndex((m) => m[2] === code);
    assert.ok(i >= 0);
    const custom = 6000 + i;
    for (const error of [
      {
        transactionMessage: `transaction verification error: Error processing Instruction 1: custom program error: 0x${custom.toString(16)}.`,
      },
      { InstructionError: [1, { Custom: custom }] },
    ]) {
      const failure = tapRejection('tap', tx, error);
      assert.ok(failure instanceof RuleError);
      assert.equal(failure.code, code);
      assert.equal(failure.status, 409);
      assert.equal(failure.message, faults[i][1]);
    }
  }
});

test('missing confirmation, other programs and signature failures never turn into timing hints', () => {
  const outside = { InstructionError: [1, { Custom: 6027 }] };
  assert.equal(tapRejection('buy', tx, outside), null);
  assert.equal(tapRejection('tap', { instructions: [{}, { programId: MEMO }] }, outside), null);
  for (const error of [
    new Error('The response was lost.'),
    { InstructionError: [0, { Custom: 6027 }] },
    { InstructionError: [1, { Custom: 6029 }] },
    { transactionMessage: 'Error processing Instruction 0: custom program error: 0x178b' },
    { transactionMessage: 'Error processing Instruction 1: custom program error: 0x178ba' },
  ])
    assert.equal(tapRejection('tap', tx, error), null);
});
