import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const localBuilder = join(process.cwd(), '.local', 'agave', 'bin', 'cargo-build-sbf');
const devnet = process.argv[2] === '--devnet';
const architecture = devnet ? 'v3' : 'v0';
const file = devnet ? 'program/beat_the_ask_v3.so' : 'program/beat_the_ask.so';
const directory = mkdtempSync(join(tmpdir(), 'beat-the-ask-sbf-'));
try {
  execFileSync(
    existsSync(localBuilder) ? localBuilder : 'cargo-build-sbf',
    [
      '--arch',
      architecture,
      '--manifest-path',
      'program/Cargo.toml',
      '--tools-version',
      'v1.59',
      '--jobs',
      '2',
      '--sbf-out-dir',
      directory,
      '--',
      '--locked',
    ],
    { stdio: 'inherit' },
  );
  copyFileSync(join(directory, 'beat_the_ask.so'), file);
  console.log('Built ' + file + ' for sBPF ' + architecture);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
