// Read-only. Only the public identity file is accessed.
import { existsSync } from 'node:fs';
import { PROGRAM, Contract } from '../../server/instructions.mjs';
import { checkedDevnet, publicIdentity, programFile, validator, genesis } from './target.mjs';
import { deployed, loaderRent, devnetBuild } from './binary.mjs';

const amount = (n) => Number(n / 1e9).toFixed(9) + ' test SOL';
const pub = publicIdentity();
console.log('Devnet preflight, read only');
const { solana, er } = await checkedDevnet();
const [version, slot, active, rent, balance, market] = await Promise.all([
  er.getVersion(),
  er.getSlot('processed'),
  deployed(solana, devnetBuild),
  loaderRent(solana, devnetBuild),
  pub ? solana.getBalance(pub) : null,
  pub ? solana.getAccountInfo(new Contract(pub).market) : null,
]);
console.log('Solana devnet genesis  ' + genesis);
console.log(
  'MagicBlock Asia        ' + validator + ' · slot ' + slot + ' · ' + version['solana-core'],
);
console.log('Program                ' + PROGRAM.toBase58());
console.log(
  'Devnet sBPF v3         ' + devnetBuild.image.length + ' bytes · SHA-256 ' + devnetBuild.hash,
);
console.log(
  'Deployed binary        ' + (active ? 'matches · deployed slot ' + active.slot : 'absent'),
);
console.log('Program + data rent    ' + amount(rent.programAndData) + ' before fees');
console.log('Loader buffer rent     ' + amount(rent.buffer) + ' during deployment');
console.log('Test operator          ' + (pub?.toBase58() ?? 'not initialized'));
if (pub) console.log('Test balance           ' + amount(balance));
const issues = [];
if (!pub) issues.push('no dedicated test operator');
if (!active && !existsSync(programFile))
  issues.push('initial deployment signer is only in the maintainer checkout');
if (!active) issues.push('program not deployed');
if (pub && !active && balance < rent.programAndData)
  issues.push('insufficient devnet funds to install the program');
if (pub && balance === 0 && active) issues.push('no devnet funds for the proof');
if (active && market) {
  console.log('Existing market        ' + new Contract(pub).market.toBase58());
  console.log(
    'Use npm run devnet:verify to check the recorded sale. Fresh broadcasts are disabled for this market.',
  );
  if (process.argv.includes('--require-ready')) process.exitCode = 2;
} else if (issues.length) {
  console.log('Pending                ' + issues.join(' · '));
  if (process.argv.includes('--require-ready')) process.exitCode = 2;
} else
  console.log(
    'Program matches and the fresh operator has a positive balance. The proof checks its own funding.',
  );
console.log('No transactions were signed or sent.');
