import { openStage, newRoomKey } from './devnet/room.mjs';
import { storefront } from '../server/http.mjs';
import { loadDemo } from '../server/demo.mjs';
import { Shop } from '../server/shop.mjs';
import { Storage } from '../server/storage.mjs';
import { holdStore } from '../server/lock.mjs';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { packageWeb, output } from './build.mjs';

async function main(args) {
  if (args.length === 1 && args[0] === '--new-key') {
    const { id, pub } = newRoomKey();
    console.log('Local room ID', id, '· Devnet sponsor', pub, '· No funds requested or sent.');
    return;
  }
  if (!(
    (args.length === 1 && args[0] === '--rehearse') ||
    (args.length === 2 && args[0] === '--broadcast-devnet' && /^[a-f0-9]{16}$/.test(args[1]))
  ))
    throw Error('Broadcast disabled. Try npm run room -- --rehearse.');
  const host = '127.0.0.1',
    port = Number(process.env.PORT || 4174);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid room port.');
  if (process.env.BTA_ORIGIN) throw Error('This room runs on loopback only.');
  const check = createServer();
  check.listen(port, host);
  await once(check, 'listening');
  await new Promise((r) => check.close(r));
  const demo = process.env.BTA_DEMO ? loadDemo(resolve(process.env.BTA_DEMO)) : null;
  const root = process.env.BTA_PREBUILT === '1' ? output : await packageWeb();
  const directory = resolve(process.env.BTA_STORE || join('.local', 'beat-the-ask', 'guest-room'));
  if (directory === output || directory.startsWith(output + '/')) throw Error('Use private storage.');
  holdStore(directory);
  const shop = new Shop({ storage: new Storage(directory) });
  const concert = await openStage(args);
  try {
    const room = storefront({ shop, root, demo, concert, live: process.env.BTA_OFFLINE !== '1' });
    room.server.listen(port, host);
    await once(room.server, 'listening');
    console.log(
      'Instant Play and',
      concert.code ? 'Live Devnet' : 'local validator rehearsal',
      'at http://' + host + ':' + port + '/live.html',
    );
    if (concert.code) console.log('Private room access code (do not share publicly)', concert.code);
    const stop = async () => {
      await room.close();
      shop.persist();
      await concert.close?.();
    };
    process.once('SIGTERM', stop);
    process.once('SIGINT', stop);
  } catch (error) {
    await concert.close?.();
    throw error;
  }
}
main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
