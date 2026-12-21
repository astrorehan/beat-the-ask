import { setTimeout as delay } from 'node:timers/promises';

// A busy public RPC may throttle transaction history before it throttles
// account reads. A failed lookup never justifies sending the transaction again.
export async function readRpc(url, init, { request = fetch, wait = delay } = {}) {
  const body = JSON.parse(init.body);
  if (!/^get[A-Z]/.test(body.method)) throw Error('Only RPC reads may be retried.');
  for (let attempt = 0; ; attempt++) {
    const result = await request(url, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if (result.status !== 429 || attempt >= 3) return result;
    const seconds = Number(result.headers.get('retry-after'));
    if (seconds > 60) return result;
    await result.body?.cancel();
    await wait((seconds > 0 ? seconds : 12) * 1000);
  }
}
