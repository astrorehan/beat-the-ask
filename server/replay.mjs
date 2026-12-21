import { Worker } from 'node:worker_threads';
import { RuleError } from './codec.mjs';

// Re-executing up to 35 transactions on the main thread would change the
// grade of a different player. Only accept existing signed receipts. Avoid
// allocating more than one verifier per room, even across multiple tabs.
export function replayLane() {
  const cache = new Map();
  let current = null;
  function run(receipt, operator) {
    const key = receipt.signature;
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    if (current) {
      if (current.key === key) return current.request;
      throw new RuleError(
        'Another receipt is being checked. Please try again in a moment.',
        'Busy',
        429,
      );
    }
    const worker = new Worker(new URL('./replay-worker.mjs', import.meta.url), {
      workerData: { receipt, operator },
      execArgv: [],
      env: {},
      resourceLimits: { maxOldGenerationSizeMb: 144 },
    });
    const request = new Promise((resolve, reject) => {
      const fail = () =>
        reject(
          new RuleError(
            'The local verifier could not finish. Download the receipt to check it separately.',
            'Replay',
            503,
          ),
        );
      const timer = setTimeout(() => {
        worker.terminate();
        fail();
      }, 12_000);
      worker.once('error', fail);
      worker.once('exit', () => {
        clearTimeout(timer);
        fail();
      });
      worker.once('message', ({ result }) => {
        if (!result)
          return reject(
            new RuleError('The signature or the replay did not match the receipt.', 'Mismatch', 422),
          );
        const answer = { receipt: key, ...result };
        cache.set(key, answer);
        if (cache.size > 32) cache.delete(cache.keys().next().value);
        resolve(answer);
      });
    }).finally(() => {
      if (current?.worker === worker) current = null;
    });
    current = { key, request, worker };
    return request;
  }
  return { run, close: () => current?.worker.terminate() };
}
