// The only public operation is listening to three account subscriptions.
// The press, the guest and the verified receipt stay in a fresh MagicSVM.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { chart } from '../shared/rules.js';
import { latencyStats } from '../shared/metrics.js';
import { Shop } from '../server/shop.mjs';
import { BASE, ER } from '../server/runtime.mjs';
import { subscribePrices, ORACLE_WS } from '../server/feeds.mjs';
import { verifyReceipt } from '../server/verify.mjs';
import { customer } from '../tests/customer.mjs';
import { collectEdition } from '../web/edition.js';

const interrupt = process.argv.includes('--interrupt');
const shop = new Shop({ stock: [] });
const player = customer(shop);
player.act('join');
const terms = { asset: 2, artwork: 0, mix: 0, title: 'Daybreak', ask: 12800, minimum: 6400 };
const frames = [];
let socket, cut, first, ready, pending;
class Subscriber extends WebSocket {
  constructor(url) {
    super(url);
    socket = this;
  }
}
function closedPress() {
  assert.equal(shop.feed().ready, false);
  assert.throws(() => player.prepare('press', terms), { code: 'Warming' });
  assert.equal(shop.records.size, 0);
}
console.log('Listening for 32 synchronized BTC, ETH and SOL frames from ' + ORACLE_WS);
await new Promise((resolve, reject) => {
  const timeout = setTimeout(
    () => done(Error('Live tape did not fill in time.')),
    interrupt ? 110000 : 70000,
  );
  let finished = false;
  function done(error) {
    if (finished) return;
    finished = true;
    clearTimeout(timeout);
    stop();
    if (error) reject(error);
    else resolve();
  }
  const stop = subscribePrices({
    WebSocketClass: Subscriber,
    onStatus(status) {
      shop.feedState = status;
      if (status === 'reconnecting' && cut && !first) {
        try {
          closedPress();
          if (pending) {
            const { signed, mint } = pending;
            assert.throws(() => shop.complete(signed), { code: 'Warming' });
            assert.equal(shop.rt.get(mint, BASE), null);
            pending = null;
            console.log('Blocked both a fresh request and a signed live press before minting.');
          }
        } catch (e) {
          done(e);
        }
      }
    },
    onFrame(frame) {
      if (finished || (cut && socket.readyState !== WebSocket.OPEN)) return;
      try {
        const feed = shop.observe(frame);
        assert.equal(feed.lastFrame.payerChange, 0);
        const at = Date.now();
        frames.push({ ...frame, cost: feed.lastFrame.runtimeMs, age: at - frame.ms });
        if (cut && !first) {
          first = { ms: frame.ms, at };
          assert.ok(
            first.ms - cut.ms > 800,
            'Expected an interruption longer than the on-chain gap limit.',
          );
          assert.equal(feed.count, 1);
          closedPress();
          console.log('Fresh tape restarted at 1/32. No samples carried across the gap.');
        }
        if (feed.count % 8 === 0)
          console.log('Verified ' + feed.count + '/32 at ' + new Date(frame.ms).toISOString());
        if (!feed.ready) return;
        if (interrupt && !cut) {
          const beforeCut = player.prepare('press', terms);
          pending = { signed: player.signIntent(beforeCut), mint: beforeCut.proposal.mint };
          cut = { at, ms: frame.ms };
          console.log('Deliberately closing the read-only socket after 32 good frames.');
          socket.close();
          return;
        }
        ready = at;
        done();
      } catch (e) {
        done(e);
      }
    },
  });
});

const checked = frames.slice(-32);
if (interrupt) assert.equal(pending, null);
const { record: rec, receipt } = player.act('press', terms);
const item = shop.entry(rec.serial);
assert.deepEqual(shop.read(item, BASE), shop.read(item, ER));
assert.equal(rec.source, 2);
assert.equal(rec.owner, player.actor);
assert.deepEqual(
  rec.prices,
  checked.map((f) => Number(f.accounts[2].readBigInt64LE(73))),
);
assert.deepEqual(
  rec.intervals,
  checked.map((f) => f.ms - rec.firstMs),
);
assert.equal(rec.firstMs, checked[0].ms);
assert.deepEqual(rec.lanes, chart(rec.prices));
assert.throws(() => player.prepare('press', terms), { code: 'DuplicatePress' });
assert.ok(shop.audit());
const proof = verifyReceipt(shop.storage.receipt(receipt), shop.authority);
assert.equal(proof.action, 'press');
const edition = await collectEdition(
  { state: shop.state(), receipt: (id) => shop.storage.receipt(id) },
  rec,
);
if (process.env.BTA_LIVE_FILE)
  await writeFile(process.env.BTA_LIVE_FILE, JSON.stringify(edition) + '\n', { flag: 'wx' });
console.log(
  JSON.stringify(
    {
      source: ORACLE_WS,
      execution: 'MagicSVM local',
      operator: shop.authority,
      frames: frames.length,
      interruption: interrupt
        ? {
            deliberate: true,
            gapMs: first.ms - cut.ms,
            nextFrameMs: first.at - cut.at,
            newTapeMs: ready - cut.at,
            stalePressBlocked: true,
            signedPressBlocked: true,
          }
        : null,
      firstStamp: new Date(rec.firstMs).toISOString(),
      lastStamp: new Date(rec.firstMs + rec.intervals.at(-1)).toISOString(),
      firstPrice: rec.prices[0] / 1e8,
      lastPrice: rec.prices.at(-1) / 1e8,
      pattern: rec.lanes.join(''),
      localExecutionMs: latencyStats(checked.map((f) => f.cost)),
      ageAtCompletionMs: latencyStats(checked.map((f) => f.age)),
      mint: rec.mint,
      baseEqualsRollup: true,
      duplicateBlocked: true,
      pressReplayed: true,
    },
    null,
    2,
  ),
);
