import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  readFileSync,
  writeFileSync,
  openSync,
  closeSync,
  mkdtempSync,
  rmSync,
  readdirSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { once } from 'node:events';
import { PROGRAM_ID } from '../../shared/rules.js';
import { localTools } from './tools.mjs';

const HOST = '127.0.0.1';
export const LOCAL_VALIDATOR = 'mAGicPQYBMvcYveUZA5F5UNNwyHvfYh5xkLS2Fr1mev';
const binary = fileURLToPath(new URL('../../program/beat_the_ask.so', import.meta.url));

async function available() {
  const test = createServer();
  test.listen(0, HOST);
  await once(test, 'listening');
  const port = test.address().port;
  await new Promise((resolve) => {
    test.close(resolve);
  });
  return port;
}

async function jsonrpc(url, method, params = []) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(5000),
  });
  const { error, result } = await response.json();
  if (error) throw Error(method + ' · ' + error.message);
  return result;
}
async function ready(child, fn, log) {
  const start = Date.now();
  while (child.exitCode === null && !child.signalCode && Date.now() - start < 25_000) {
    try {
      if (await fn()) return;
    } catch {}
    await wait(90);
  }
  throw Error(
    'Could not launch validator (' + child.exitCode + ' ' + child.signalCode + '). Read ' + log,
  );
}

// Seed the same delegation program and accounts bundled with
// mb-test-validator into a private, offline Surfpool instance. Only bootstrap
// fixtures and the compiled program are written with surfnet_setAccount.
// Every market action after that point must pass transaction verification.
async function loadPrograms(dumps, base, install) {
  const call = (method, params) => jsonrpc(base, method, params);
  const set = (address, info) => call('surfnet_setAccount', [address, info]);
  const files = readdirSync(dumps);
  for (const file of files.filter((name) => name.endsWith('.json'))) {
    const {
      pubkey,
      account: { owner, lamports, data, executable },
    } = JSON.parse(readFileSync(join(dumps, file)));
    await set(pubkey, {
      owner,
      lamports,
      executable,
      data: Buffer.from(data[0], 'base64').toString('hex'),
    });
  }
  async function load(path, id) {
    const data = readFileSync(path);
    const owner = 'BPFLoader2111111111111111111111111111111111';
    const lamports = await call('getMinimumBalanceForRentExemption', [data.length]);
    await set(id, { data: data.toString('hex'), owner, lamports, executable: true });
    const { value } = await call('getAccountInfo', [
      id,
      { encoding: 'base64', commitment: 'processed' },
    ]);
    if (!value?.executable || !Buffer.from(value.data[0], 'base64').equals(data))
      throw Error('Failed to load ' + id);
  }
  for (const name of files.filter((n) => /^(DELe|noop).*\.so$/.test(n)))
    await load(join(dumps, name), name.slice(0, -3));
  if (install) await install();
  else await load(binary, PROGRAM_ID);
}

export async function startStack({ install } = {}) {
  const { dir, surf, er, dumps } = localTools();
  const run = mkdtempSync(join(dir, 'session-'));
  const children = [];
  let stopping = false;
  function launch(path, args, file) {
    const fd = openSync(file, 'w', 0o600);
    const child = spawn(path, args, {
      cwd: run,
      stdio: ['ignore', fd, fd],
      env: {
        PATH: process.env.PATH,
        HOME: run,
        RUST_LOG: process.env.BTA_TRACE ? 'info,magicblock_chainlink=debug' : 'info',
        RAYON_NUM_THREADS: '2',
        TOKIO_WORKER_THREADS: '2',
        SURFPOOL_DISABLE_TELEMETRY: 'true',
      },
    });
    closeSync(fd);
    children.push(child);
    child.on('error', (err) => console.error('Validator process failed.', err.message));
    return child;
  }
  const kill = () =>
    children.forEach((child) => {
      if (child.exitCode === null && !child.signalCode) child.kill('SIGKILL');
    });
  process.on('exit', kill);
  async function stop() {
    if (stopping) return;
    stopping = true;
    for (const child of [...children].reverse()) {
      if (child.exitCode !== null || child.signalCode) continue;
      const ended = once(child, 'exit').catch(() => {});
      child.kill('SIGINT');
      const timer = setTimeout(() => child.kill('SIGKILL'), 3500);
      await ended;
      clearTimeout(timer);
    }
    process.off('exit', kill);
    rmSync(run, { recursive: true, force: true });
  }
  try {
    const port = await available(),
      ws = await available(),
      rpc = await available();
    const base = 'http://' + HOST + ':' + port,
      rollup = 'http://' + HOST + ':' + rpc;
    const solLog = join(dir, 'surfpool.log'),
      erLog = join(dir, 'validator.log');
    const sol = launch(
      surf,
      [
        'start',
        '--offline',
        '--host',
        HOST,
        '--no-deploy',
        '--no-tui',
        '--no-studio',
        '--yes',
        '--disable-instruction-profiling',
        '--max-profiles',
        '10',
        '--port',
        String(port),
        '--ws-port',
        String(ws),
        '--tpu-quic-port',
        '0',
      ],
      solLog,
    );
    await ready(
      sol,
      async () => (await jsonrpc(base, 'getVersion'))?.['surfnet-version'] === '1.11.0',
      solLog,
    );
    await loadPrograms(
      dumps,
      base,
      install && (() => install({ base, run, ws: 'ws://' + HOST + ':' + ws })),
    );
    const config = join(run, 'validator.toml');
    writeFileSync(config, '[metrics]\naddress = "127.0.0.1:' + (await available()) + '"\n');
    const roll = launch(
      er,
      [
        config,
        '--remotes',
        base,
        '--remotes',
        'ws://' + HOST + ':' + ws,
        '-l',
        HOST + ':' + rpc,
        '--lifecycle',
        'ephemeral',
        '--storage',
        join(run, 'ledger'),
        '--no-tui',
      ],
      erLog,
    );
    await ready(
      roll,
      async () =>
        (await jsonrpc(rollup, 'getIdentity')).identity === LOCAL_VALIDATOR &&
        readFileSync(erLog, 'utf8').includes('Magic fee vault delegated'),
      erLog,
    );
    return { base, rollup, validator: LOCAL_VALIDATOR, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
