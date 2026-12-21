import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { Connection } from '@solana/web3.js';
import { PROGRAM } from '../../server/instructions.mjs';
import { until } from '../../server/rpc/runtime.mjs';
import { programFile, dir, base, keyAt, makeSigner, ensure, checkedDevnet } from './target.mjs';
import { deployed, loaderRent, devnetBuild, localBuild } from './binary.mjs';
import { resumeBuffer } from './buffer.mjs';

const archive = join(dir, 'agave-4.5.0.tar.bz2');
const cli = join(dir, 'solana-release/bin/solana');
const source =
  'https://github.com/anza-xyz/agave/releases/download/v4.5.0/solana-release-x86_64-unknown-linux-gnu.tar.bz2';
const pkg = 'cac2dbc6ac279d0742baa5750d6ce09fded5fbac18409afce862ff97b56ceb5f';
const expected = 'c28f072c65d33d5f88a702a23f225b3d097a36cb8687fee5922fac1e7f0c08a2';
const matches = (path, hash) =>
  existsSync(path) && createHash('sha256').update(readFileSync(path)).digest('hex') === hash;

function pinnedCli() {
  ensure(
    process.platform === 'linux' && process.arch === 'x64',
    'This CLI installer is for Linux x86-64.',
  );
  if (matches(cli, expected)) return cli;
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!matches(archive, pkg))
    execFileSync(
      'curl',
      [
        '--proto',
        '=https',
        '--location',
        '--fail',
        '--retry',
        '2',
        '--max-time',
        '210',
        '--output',
        archive,
        source,
      ],
      { stdio: 'inherit' },
    );
  ensure(matches(archive, pkg), 'Unexpected Agave distribution digest.');
  execFileSync('tar', ['-xjf', archive, 'solana-release/bin/solana'], { cwd: dir, stdio: 'inherit' });
  ensure(matches(cli, expected), 'Unexpected Solana CLI digest.');
  return cli;
}

export async function deployFresh({ rpc, working, payerFile, bufferFile, devnet = false }) {
  const build = devnet ? devnetBuild : localBuild;
  let connection;
  if (devnet) {
    ensure(
      rpc === base && process.argv.includes('--broadcast-devnet'),
      'Devnet deployment is opt-in.',
    );
    connection = (await checkedDevnet()).solana;
  } else {
    ensure(/^http:\/\/127\.0\.0\.1:\d+$/.test(rpc), 'Expected a local Surfpool RPC.');
    connection = new Connection(rpc, 'confirmed');
    ensure(
      (await connection.getVersion())['surfnet-version'] === '1.11.0',
      'Expected Surfpool 1.11.0.',
    );
  }
  ensure(
    !(await deployed(connection, build)),
    'This tool only does initial deployments. The program already exists.',
  );
  ensure(
    existsSync(programFile),
    'The private initial deployment signer must be present in the maintainer checkout.',
  );
  keyAt(programFile, PROGRAM);
  const payer = keyAt(payerFile);
  const required = await loaderRent(connection, build);
  const paid = await connection.getBalance(payer.publicKey);
  ensure(
    paid >= required.programAndData + 5_000_000,
    'Insufficient test balance for the program rent and deployment fee reserve.',
  );
  const buffer = makeSigner(bufferFile).publicKey;
  const binary = pinnedCli();
  if (devnet && (await connection.getAccountInfo(buffer))) {
    await resumeBuffer(connection, buffer, payer, build.image);
    ensure(!(await deployed(connection, build)), 'Program already deployed during upload.');
  }
  let stdout;
  try {
    const run = await promisify(execFile)(
      binary,
      [
        'program',
        'deploy',
        '--url',
        rpc,
        '--keypair',
        payerFile,
        '--program-id',
        programFile,
        '--buffer',
        bufferFile,
        '--use-rpc',
        '--max-sign-attempts',
        '3',
        '--output',
        'json',
        '--commitment',
        'confirmed',
        build.path,
      ],
      {
        cwd: working,
        env: {
          HOME: working,
          PATH: process.env.PATH,
          RAYON_NUM_THREADS: '2',
          TOKIO_WORKER_THREADS: '2',
        },
        timeout: devnet ? 360_000 : 100_000,
        maxBuffer: 2_000_000,
      },
    );
    stdout = run.stdout;
  } catch (error) {
    const detail = error.stderr
      ?.split('\n')
      .find((l) => l.startsWith('Error:'))
      ?.slice(0, 220);
    throw Error(
      'Solana CLI deployment failed. ' + (detail ?? 'Check RPC availability and the loader buffer.'),
    );
  }
  const result = JSON.parse(stdout);
  ensure(
    result.programId === PROGRAM.toBase58() && result.signature,
    'Unexpected program deployment result.',
  );
  const live = await until(
    () => deployed(connection, build),
    'Program bytes are not visible.',
    25_000,
    500,
  );
  ensure(live.authority === payer.publicKey.toBase58(), 'Unexpected upgrade authority.');
  return { ...live, signature: result.signature };
}
