import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Shop } from '../server/shop.mjs';
import { Storage } from '../server/storage.mjs';
import { verifyReceipt } from '../server/verify.mjs';
import { openStore, click, dialogClick, modal, saved, title } from './browser.mjs';
import { single } from './customer.mjs';
import { cutResponse, checkDelivery } from './cut-response.mjs';

test('an interrupted purchase is reconciled by reading the signed sale once, even without live updates', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'bta-reconcile-'));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const shop = new Shop({ stock: single, storage: new Storage(dir) });
  const { page: p, service } = await openStore(t, { shop, timeout: 9000 });
  await click(p, 'buy');
  await title(p, 'Buy this record?');
  // Only the automatic join arrives. Drop the purchase before it leaves
  // the browser, and check that no automatic resend or celebration occurs.
  let outgoing = 0;
  await p.route('**/api/complete', (route) => {
    if (++outgoing === 1) return route.continue();
    return route.abort('failed');
  });
  await dialogClick(p, 'confirm-buy');
  await modal(p)
    .getByText(/Purchase unconfirmed/)
    .waitFor();
  assert.equal(outgoing, 2);
  assert.equal(shop.state().players[0].balance, 38400);
  assert.equal(shop.state().trades, 0);
  assert.equal(shop.state().records[0].ask, 12800);
  assert.equal(await modal(p).locator('.celebration').count(), 0);
  await p.unroute('**/api/complete');

  // Only this explicit second click may authorize a fresh proposal.
  shop.onChange = () => {};
  const trace = cutResponse(service, shop);
  const start = performance.now();
  await dialogClick(p, 'confirm-buy');
  await title(p, 'It’s yours!');
  await modal(p)
    .getByText(/verified your purchase from the signed receipt/)
    .waitFor();
  const elapsed = Math.round(performance.now() - start);
  assert.ok(trace.reads >= 1);
  checkDelivery(trace, t);
  assert.equal(trace.receipts, 1);
  assert.equal((await saved(p)).replace(/\s/g, ''), '256cr');
  const restored = new Shop({ storage: new Storage(dir) });
  const { records, trades, history, players } = restored.state();
  assert.equal(trades, 1);
  assert.equal(history.filter((e) => e.action === 'buy').length, 1);
  assert.equal(records[0].owner, players[0].key);
  assert.equal(players[0].balance, 25600);
  assert.equal(records[0].sale.price, 12800);
  assert.equal(records[0].proof.sale, shop.state().records[0].proof.sale);
  verifyReceipt(restored.storage.receipt(records[0].proof.sale), restored.authority);
  assert.ok(restored.audit());
  t.diagnostic(
    'No request reached the store on the first attempt. On explicit approval the connection closed after commit. ' +
      elapsed +
      ' ms from click to verified UI, ' +
      trace.reads +
      ' state GET, 1 receipt GET. Restart confirmed 1 sale and a 128 cr debit.',
  );
});

test('a different signed receipt cannot substitute for a lost purchase response', async (t) => {
  const shop = new Shop({ stock: single });
  const { page: p, service } = await openStore(t, { shop });
  await click(p, 'profile');
  await dialogClick(p, 'enroll');
  await modal(p).locator('[data-do=bank]').waitFor();
  await dialogClick(p, 'close');
  const other = shop.storage.receipt(shop.state().records[0].proof.press);
  const trace = cutResponse(service, shop, true);
  let substituted = 0;
  await p.route('**/api/receipts/*', (route) => {
    substituted++;
    return route.fulfill({ json: other });
  });
  await click(p, 'buy');
  await dialogClick(p, 'confirm-buy');
  await modal(p)
    .getByText(/Purchase unconfirmed/)
    .waitFor();
  assert.equal(await modal(p).locator('.celebration').count(), 0);
  checkDelivery(trace, t);
  assert.equal(substituted, 1);
  assert.equal(shop.state().trades, 1);
  assert.equal(shop.state().players[0].balance, 25600);
});
