import { readFileSync, statSync } from 'node:fs';
import { verifyReceipt } from '../server/verify.mjs';
import { credits } from '../shared/rules.js';

const [file, operator] = process.argv.slice(2);
try {
  if (!file) throw Error('Usage: npm run verify -- <receipt.json> [trusted-operator-public-key]');
  if (statSync(file).size > 1_000_000) throw Error('Receipt exceeds 1 MB.');
  const result = verifyReceipt(JSON.parse(readFileSync(file, 'utf8')), operator);
  console.log(result.outcome);
  console.log('Operator  ' + result.operator + (operator ? ' (pinned)' : ' (self-reported)'));
  console.log(
    'Action    ' +
      result.action +
      (result.record ? ' · #' + result.edition + ' ' + result.record : ''),
  );
  console.log('Signed    ' + result.signaturesChecked + ' transactions checked');
  console.log(
    'Replayed  ' + result.transactionsReplayed + ' transactions · ' + result.computeUnits + ' CU',
  );
  if (result.strikes !== undefined)
    console.log('Take      ' + result.strikes + ' inputs · ' + result.points + '/64');
  if (result.payment !== undefined)
    console.log(
      'Sale      ' +
        credits(result.payment) +
        ' cr · ' +
        credits(result.assistance) +
        ' cr to the assisting player',
    );
  console.log(
    'Local MagicSVM only. Replay does not establish that a public chain accepted the transaction.',
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
