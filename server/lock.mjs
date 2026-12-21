import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

// Each store has exactly one journal writer. An OS-backed lock survives
// PID reuse in another container namespace and disappears on SIGKILL.
// No keys, transactions or other application data go into this database.
export function holdStore(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const lock = new DatabaseSync(join(directory, 'writer.sqlite'));
  try {
    lock.exec('BEGIN EXCLUSIVE');
  } catch (error) {
    lock.close();
    if (error.errcode === 5)
      throw Error('Another process is already serving this store.', { cause: error });
    throw error;
  }
  // Keep a strong reference to this connection for the process lifetime.
  const release = () => {
    if (lock.isOpen) lock.close();
    process.off('exit', release);
  };
  process.once('exit', release);
  return release;
}
