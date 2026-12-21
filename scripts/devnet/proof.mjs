// This command cannot be invoked by the web service. Its public branch is
// deliberately explicit and restricted to one fresh test market on devnet.
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYSVAR_CLOCK_PUBKEY } from '@solana/web3.js';
import { Contract } from '../../server/instructions.mjs';
import { ProofStorage, ProofTransport } from './checkpoint.mjs';
import { BASE, ER } from '../../server/runtime.mjs';
import { dedicatedWallet, checkedDevnet, dir, ensure, makeSigner, validator } from './target.mjs';
import { checkFinality, checkRollupHistory, confirmIntegration } from './evidence.mjs';
import { exercise } from './exercise.mjs';
import { deployed, devnetBuild } from './binary.mjs';

import { samples } from '../../shared/samples.js';
import trail from '../../assets/devnet-ownership.json' with { type: 'json' };

const cluster = 'devnet';
const destination = join(dir, 'devnet-proof.json');
const example = fileURLToPath(new URL('../../assets/devnet-proof.json', import.meta.url));

function show(result) {
  const { record, settlement, inputs, paid, validator: identity, cluster: chain } = result;
  ensure(chain === cluster && identity === validator, 'Devnet evidence required.');
  console.log(inputs + ' inputs · ' + paid / 100 + ' cr sale · confirmed on devnet');
  console.log('Program     ' + result.program + ' · SHA-256 ' + result.binary);
  console.log(
    'Test split  ' + result.seller / 100 + ' cr seller · ' + result.reward / 100 + ' cr helper',
  );
  console.log('Buyer       ' + result.buyer);
  console.log('Mint        https://explorer.solana.com/address/' + result.mint + '?cluster=devnet');
  console.log('Delegation  https://explorer.solana.com/tx/' + record.signature + '?cluster=devnet');
  console.log(
    'Commit      https://explorer.solana.com/tx/' + settlement.signature + '?cluster=devnet',
  );
}
async function verify(file) {
  ensure(statSync(file).size <= 1_500_000, 'Unexpected proof size.');
  const input = JSON.parse(readFileSync(file, 'utf8'));
  ensure(
    input.format === 'bta.integration.v1' &&
      input.cluster === cluster &&
      input.validator === validator,
    'Expected an integration receipt from MagicBlock Asia on devnet.',
  );
  const { solana, er } = await checkedDevnet();
  const { recording, operator } = input;
  const ownership = recording.sale.signature === samples.devnet.sale ? trail : undefined;
  const result = await confirmIntegration({
    rpc: solana,
    cluster,
    validator,
    operator,
    recording,
    er,
    ownership,
  });
  const count = await checkFinality(solana, recording, result.deploymentSlot);
  console.log(count + ' finalized base transactions · deployed at slot ' + result.deploymentSlot);
  const rollupCount = await checkRollupHistory(er, recording);
  console.log(rollupCount + ' finalized rollup transactions · MagicBlock Asia');
  show(result);
  if (result.resale) {
    const { base, er, commit, report } = result.resale;
    console.log(
      'Through resale · ' +
        (count + base) +
        ' finalized Solana transactions · ' +
        (rollupCount + er) +
        ' finalized rollup transactions checked',
    );
    console.log(
      'Buy → withdraw → send → return → relist → buy back · ' +
        report.steps.at(-1).amount / 100 +
        ' cr',
    );
    console.log('Both parts kept · MIDI SHA-256 ' + report.midiSha256);
    console.log('Resale      https://explorer.solana.com/tx/' + commit + '?cluster=devnet');
  }
}
async function run() {
  const args = process.argv.slice(2);
  if (args[0] === '--verify' && args.length <= 2)
    return verify(args[1] || (existsSync(example) ? example : destination));
  ensure(
    args.length === 1 && args[0] === '--broadcast-devnet',
    'Broadcast disabled. Use npm run devnet:check for read-only checks.',
  );
  ensure(!existsSync(destination), 'An earlier proof exists. Use npm run devnet:verify to check it.');
  const wallet = dedicatedWallet();
  const { solana, er } = await checkedDevnet();
  const active = await deployed(solana, devnetBuild);
  ensure(active, 'The program has not been deployed on devnet.');
  ensure(
    !active.authority || active.authority === wallet.publicKey.toBase58(),
    'The test operator is not the upgrade authority of this build.',
  );
  const market = new Contract(wallet.publicKey).market;
  const [balance, prior, clock] = await Promise.all([
    solana.getBalance(wallet.publicKey),
    solana.getAccountInfo(market),
    er.getAccountInfo(SYSVAR_CLOCK_PUBKEY),
  ]);
  ensure(!prior, 'This operator already has a market. Nothing was sent.');
  // Conservative project budget for account rents, delegation deposits,
  // transaction fees and two test allocations. Not a protocol minimum.
  ensure(balance >= 150_000_000, 'Keep at least 0.15 test SOL for this separate proof run.');
  ensure(
    clock && Math.abs(Number(clock.data.readBigInt64LE(32)) - Math.floor(Date.now() / 1000)) <= 1,
    'The validator and local clocks differ too much to play.',
  );
  const runtime = new ProofTransport(
    {
      connections: { [BASE]: solana, [ER]: er },
      validator,
      cluster,
      engine: 'Solana devnet + MagicBlock Asia',
      binary: active.binary,
    },
    wallet,
  );
  await runtime.loadNetwork();
  const artists = ['passer', 'buyer'].map((role) => makeSigner(join(dir, role + '-keypair.json')));
  const proof = await exercise({
    runtime,
    storage: new ProofStorage(null, wallet),
    artists,
    report: console.log,
    save: (payload) =>
      writeFileSync(destination, JSON.stringify(payload, null, 2) + '\n', {
        flag: 'wx',
        mode: 0o600,
      }),
  });
  console.log('Saved checkable transactions to ' + destination);
  show(proof);
}
run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
