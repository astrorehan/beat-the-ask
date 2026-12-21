// Optional two-process rehearsal. No validator binaries, ledgers or private
// keys belong in the source tree, the browser bundle or the public archive.
import { readFileSync, existsSync, copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('../../', import.meta.url));
const toolchain = join(root, 'tools/localnet');
const dir = join(root, '.local/beat-the-ask/validator');
const archive = join(dir, 'surfpool.tgz');
const npmRoot = join(dir, 'node_modules/@magicblock-labs');
const er = join(npmRoot, 'ephemeral-validator-linux-x64/bin/ephemeral-validator');
const dumps = join(npmRoot, 'ephemeral-validator/bin/local-dumps');
const surf = join(dir, 'surfpool');
const release =
  'https://github.com/solana-foundation/surfpool/releases/download/v1.11.0/surfpool-linux-x64.tar.gz';
const digest = '6b680319a5567ca4df5cb0f8022e562fd9ea9a86b99d5012ba9b6b188bb07765';

export function localTools() {
  if (process.platform !== 'linux' || process.arch !== 'x64')
    throw Error(
      'The bundled localnet installer supports Linux x86-64. Use npm start on this platform.',
    );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const lock = join(dir, 'package-lock.json');
  if (
    !existsSync(er) ||
    !existsSync(dumps) ||
    !existsSync(lock) ||
    !readFileSync(lock).equals(readFileSync(join(toolchain, 'package-lock.json')))
  ) {
    for (const name of ['package.json', 'package-lock.json'])
      copyFileSync(join(toolchain, name), join(dir, name));
    execFileSync('npm', ['ci', '--no-fund', '--no-audit', '--ignore-scripts', '--omit=optional'], {
      cwd: dir,
      stdio: 'inherit',
    });
  }
  const valid = () =>
    existsSync(archive) &&
    createHash('sha256').update(readFileSync(archive)).digest('hex') === digest;
  if (!valid()) {
    execFileSync(
      'curl',
      [
        '--fail',
        '--show-error',
        '--location',
        '--retry',
        '2',
        '--max-time',
        '180',
        '--output',
        archive,
        release,
      ],
      { cwd: dir, stdio: 'inherit' },
    );
    if (!valid()) throw Error('Unexpected Surfpool archive digest.');
  }
  if (
    !existsSync(surf) ||
    createHash('sha256').update(readFileSync(surf)).digest('hex') !== SURF_HASH
  ) {
    execFileSync('tar', ['-xzf', archive, 'surfpool'], { cwd: dir });
  }
  if (createHash('sha256').update(readFileSync(surf)).digest('hex') !== SURF_HASH)
    throw Error('Unexpected Surfpool binary.');
  if (createHash('sha256').update(readFileSync(er)).digest('hex') !== ER_HASH)
    throw Error('Unexpected MagicBlock binary.');
  return { dir, surf, er, dumps };
}

const SURF_HASH = 'a65b95cb5c8706b715530cf956240f5bfae7590a32142541ff8c08827a323897';
const ER_HASH = 'f209a43de1617ae7d1beadaffe7f0bbcb7f4bebde28704ce5791b43d66b4577c';
