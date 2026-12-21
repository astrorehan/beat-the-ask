import { parentPort, workerData } from 'node:worker_threads';
import { verifyReceipt } from './verify.mjs';

// Separate V8 isolate and fresh MagicSVM. This worker gets only a sealed
// receipt and the operator's public address. It has no live shop object.
try {
  const result = verifyReceipt(workerData.receipt, workerData.operator);
  parentPort.postMessage({ result });
} catch {
  parentPort.postMessage({ error: true });
}
