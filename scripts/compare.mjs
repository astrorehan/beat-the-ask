// Two independent runs of the same 64 key presses. Pin the public recordings,
// check every signature, replay the program and isolate the one grade change.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { credits } from '../shared/rules.js';
import { comparePair } from '../web/comparison.js';
import { verifyReceipt } from '../server/verify.mjs';
import { BINARY_HASH } from '../server/runtime.mjs';

export const recordings = () => ({
  first: readFileSync(new URL('../assets/late-note.json', import.meta.url), 'utf8'),
  second: readFileSync(new URL('../assets/afterglow.json', import.meta.url), 'utf8'),
});
export async function compareTakes(data = recordings()) {
  return comparePair(data, (receipt, operator, binary) => {
    assert.equal(binary, BINARY_HASH);
    const outcome = verifyReceipt(receipt, operator);
    assert.equal(outcome.action, receipt.payload.action);
  });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { first, second, change } = await compareTakes();
  console.log('BEAT THE ASK    Two local sales of the same score');
  console.log(
    'Same 32 observations, seller terms and 64 signed key choices. Different mints and guests.',
  );
  console.log(
    `One grade changed · ${change.role === 'finish' ? 'helper' : 'buyer'} · beat ${change.first.beat} · key ${change.first.lane}`,
  );
  console.log('                  Offset    Points    Shared    Buyer    Seller    Helper');
  for (const [label, record, note] of [
    ['First take', first, change.first],
    ['Second take', second, change.second],
  ]) {
    const q = record.story.quote;
    const text = [
      note.offset + ' ms',
      note.points + '/2',
      credits(q.publicPrice),
      credits(q.total),
      credits(q.seller),
      credits(q.helper),
    ];
    console.log(
      label.padEnd(14) +
        text.map((value, i) => String(value).padStart([9, 10, 10, 9, 10, 10][i])).join(''),
    );
  }
  console.log(
    `Verified ${first.signatures + second.signatures} signatures and ${first.baseCommits + second.baseCommits} validator commits across both local sessions.`,
  );
  console.log(
    'Offsets use operator arrival time after latency compensation. No real funds or public settlement.',
  );
}
