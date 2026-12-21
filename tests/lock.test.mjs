import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { holdStore } from '../server/lock.mjs';

test('only one process can write a store, and a killed writer leaves no stale lock', async (t) => {
  const path = mkdtempSync(join(tmpdir(), 'bta-check-'));
  const source = `import {holdStore}from ${JSON.stringify(new URL('../server/lock.mjs', import.meta.url).href)};
    holdStore(process.argv[1]);
    process.send('locked');
    process.on('message',()=>{});`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', source, path], {
    stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
  });
  t.after(() => {
    if (child.exitCode === null && !child.killed) child.kill();
    rmSync(path, { recursive: true, force: true });
  });
  const [state] = await once(child, 'message', { signal: AbortSignal.timeout(5000) });
  assert.equal(state, 'locked');
  assert.throws(() => holdStore(path), /already serving/);
  const ended = once(child, 'exit');
  child.kill('SIGKILL');
  await ended;
  const unlock = holdStore(path);
  try {
    assert.throws(() => holdStore(path), /already serving/);
  } finally {
    unlock();
  }
  holdStore(path)();
});
