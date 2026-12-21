// Independently replay an entire record, including the sale, without
// booting a room, opening a wallet, executing HTML or decoding media.
import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { extname } from 'node:path';
import { openEdition } from '../web/edition.js';
import { readMusic } from '../web/sleeve-file.js';
import { readChallenge } from '../web/challenge.js';
import { artSource } from '../web/ui.js';
import { credits } from '../shared/rules.js';
import { verifyReceipt } from '../server/verify.mjs';
import { followToken, printCustody } from './custody.mjs';
import { devnetEdition, samples, daybreak } from '../shared/samples.js';

const root = new URL('../', import.meta.url);
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const known = samples.second.operator;
const sampleKeys = [...Object.values(samples), daybreak].map((s) => s.operator);
const sample = new URL('assets/afterglow.json', root);
function expect(ok, reason) {
  if (!ok) throw Error(reason);
}
function packet(file) {
  expect(statSync(file).size <= 20_000_000, 'File exceeds the 20 MB limit.');
  const bytes = readFileSync(file);
  const type = file === sample ? '.json' : extname(file).toLowerCase();
  switch (type) {
    case '.html': {
      // Only parse the data segment. Never evaluate a downloaded script.
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      const match = text.match(/<script type="application\/json" id="pressing">([^<]+)<\/script>/);
      expect(match, 'Missing player data.');
      return JSON.parse(match[1]);
    }
    case '.png':
      return readMusic(bytes);
    case '.json': {
      const data = JSON.parse(bytes.toString('utf8'));
      if (data.format === 'bta.custody.v1') return { custody: data };
      return { edition: data.format === 'bta.integration.v1' ? devnetEdition(data) : data };
    }
    default:
      throw Error('Choose a Beat the Ask HTML, PNG or edition JSON.');
  }
}

async function inspect() {
  const [file, operator] = process.argv.slice(2);
  const { edition, cover, challenge, custody } = packet(file || sample);
  if (custody) {
    const key =
      operator ||
      (custody.edition?.source?.cluster === 'devnet'
        ? samples.devnet.operator
        : samples.custody.operator);
    const { report } = await followToken(custody, { operator: key });
    console.log('Operator   ' + key);
    printCustody(report);
    console.log('Recorded history. This check cannot establish current ownership.');
    return;
  }
  const claimedKey = edition?.source?.operator;
  const key = operator || (!file ? known : sampleKeys.includes(claimedKey) ? claimedKey : null);
  const checked = await openEdition(edition, key);
  const { r, verified, inputs, signatures, baseCommits, story } = checked;
  const reply = challenge === undefined ? null : readChallenge(edition, checked, challenge);
  const claimed = edition.source.operator;
  if (file && extname(file).toLowerCase() !== '.json') {
    expect(typeof cover === 'string' && cover.length <= 1_500_000, 'Missing or invalid artwork.');
    const coverHash = digest(Buffer.from(cover, 'base64'));
    const valid = [false, true].some((small) => {
      const url = new URL('web' + artSource(r, claimed, small), root);
      return digest(readFileSync(url)) === coverHash;
    });
    expect(valid, 'Cover does not match this recording.');
  }
  const ordered = [...verified.values()].sort((a, b) => a.p.time - b.p.time);
  const results = ordered.map(({ receipt }) => verifyReceipt(receipt, claimed));
  console.log('BEAT THE ASK   ' + r.title + '   #' + r.serial);
  console.log('Operator   ' + claimed + ' · ' + (key ? 'pinned' : 'self-reported'));
  console.log('Program    SHA-256 ' + edition.source.binary);
  if (edition.source.cluster === 'devnet')
    console.log('Solana devnet recording · MagicSVM replay uses local compute metering.');
  console.log('Mint       ' + r.mint);
  console.log(
    'Receipts   ' +
      verified.size +
      ' checked · ' +
      signatures +
      ' signatures · ' +
      inputs +
      ' inputs · ' +
      baseCommits +
      ' validator commits',
  );
  for (const check of results) {
    const label = check.action.padEnd(15);
    if (check.clockCorrections)
      console.log('  Matched ' + check.clockCorrections + ' local ER clock boundaries.');
    const score = check.strikes ? ' · ' + check.points + '/64' : '';
    console.log(
      '  ' +
        label +
        ' ' +
        check.transactionsReplayed +
        ' SBF transactions replayed · ' +
        check.computeUnits +
        ' CU' +
        score,
    );
  }
  if (story) {
    const q = story.quote;
    console.log(
      `Sale       ${credits(story.ask)} ask → ${credits(q.publicPrice)} public → ${credits(q.total)} paid`,
    );
    console.log(
      `Split      ${credits(q.seller)} seller + ${credits(q.helper)} helper · ${credits(story.minimum)} minimum`,
    );
  }
  console.log('Local replay matched. The receipts cover the music and recorded actions.');
  if (reply)
    console.log(
      `Practice   ${reply.points}/64 · ${reply.label} · unsigned challenge. Only the original record has receipts.`,
    );
  console.log(
    'This check cannot attest to current ownership, public settlement or the pixels, sound or code of a supplied file.',
  );
}
inspect().catch((error) => {
  console.error('Check failed. ' + error.message);
  process.exitCode = 1;
});
