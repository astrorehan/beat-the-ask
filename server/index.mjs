import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Storage } from './storage.mjs';
import { Shop } from './shop.mjs';
import { storefront } from './http.mjs';
import { loadDemo } from './demo.mjs';

const config = process.env;
const host = config.HOST || '127.0.0.1';
const port = Number(config.PORT || 4173);
const project = fileURLToPath(new URL('..', import.meta.url));
const output = join(project, 'dist');
const demo = config.BTA_DEMO ? loadDemo(resolve(config.BTA_DEMO)) : null;
const directory = resolve(config.BTA_STORE || join(project, '.local/beat-the-ask/shop'));
if (directory === output || directory.startsWith(output + '/'))
  throw Error('The shop state must be outside the public directory.');
const rpcMode = process.argv.includes('--validator');
const live = !rpcMode && config.BTA_OFFLINE !== '1';
const origin = config.BTA_ORIGIN ? new URL(config.BTA_ORIGIN).origin : null;
if (
  origin &&
  (origin === 'null' ||
    !origin.startsWith('https://') ||
    new URL(config.BTA_ORIGIN).href !== origin + '/')
)
  throw Error('BTA_ORIGIN must be a single secure website origin with no path.');
if (!rpcMode) {
  const { holdStore } = await import('./lock.mjs');
  holdStore(directory);
}
const root =
  config.BTA_PREBUILT === '1' ? output : await (await import('../scripts/build.mjs')).packageWeb();
if (!existsSync(join(root, 'index.html')))
  throw Error('Store assets missing. Run npm run build first.');
let stack, shop, room;
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  if (room) await room.close();
  if (stack) await stack.stop();
  else shop?.persist();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
if (rpcMode) {
  console.log('Starting a new two-validator room. No previous sessions will be loaded.');
  const { startStack } = await import('../scripts/localnet/stack.mjs');
  const { RpcShop } = await import('./rpc/shop.mjs');
  stack = await startStack();
  if (closing) {
    await stack.stop();
    process.exit(0);
  }
  try {
    shop = await RpcShop.open(stack);
  } catch (error) {
    await stack.stop();
    throw error;
  }
  console.log('Base RPC  ' + stack.base + ' · MagicBlock RPC  ' + stack.rollup);
} else shop = new Shop({ storage: new Storage(directory) });
if (closing) {
  await stack?.stop();
  process.exit(0);
}
room = storefront({ shop, root, live, localOnly: true, publicOrigin: origin, demo });
room.server.listen(port, host);
await once(room.server, 'listening');
const address = room.server.address();
console.log('BEAT THE ASK   http://' + (host === '::1' ? '[::1]' : host) + ':' + address.port);
console.log(
  (rpcMode ? 'Surfpool + MagicBlock local' : 'MagicSVM local') +
    ' · ' +
    shop.records.size +
    ' records · ' +
    (live ? 'live prices on demand' : 'archived prices only'),
);
console.log('House public key  ' + shop.authority);
if (demo) console.log('Interactive demo and playable records available at /demo/');
