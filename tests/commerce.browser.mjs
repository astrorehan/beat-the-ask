import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  openStore,
  action,
  click,
  modal,
  dialogClick,
  closeDialog,
  title,
  submit,
  saved,
} from './browser.mjs';

test('buy, relist, withdraw SPL, send to a guest, return and redeem store credits in Chromium', async (t) => {
  const { open, page, shop } = await openStore(t);
  const b = await open('?guest=2');
  const a = page;
  const sheet = modal(a);
  await click(b, 'profile');
  await dialogClick(b, 'enroll');
  await action(modal(b), 'bank').waitFor();
  await closeDialog(b);
  const recipient = shop.state().players[0].key;
  await click(a, 'buy');
  await title(a, 'Buy this record?');
  assert.equal(shop.state().players.length, 1);
  await dialogClick(a, 'confirm-buy');
  await title(a, 'It’s yours!');
  assert.equal((await saved(a)).replace(/\s/g, ''), '256cr');
  assert.equal(shop.state().players[1].balance, 25600);
  await dialogClick(a, 'manage');
  await dialogClick(a, 'list');
  await sheet.locator('[name=ask]').fill('140');
  assert.match(await sheet.locator('[data-half]').innerText(), /102/);
  await submit(a);
  await title(a, 'Listed for sale');
  assert.equal(shop.state().records[0].ask, 14000);
  await dialogClick(a, 'share');
  const link = await sheet.locator('#share-link').inputValue();
  assert.equal(new URL(link).search, '?record=1');
  await closeDialog(a);
  await click(a, 'unlist');
  await dialogClick(a, 'execute-change');
  await action(sheet, 'withdrawToken').waitFor();
  assert.equal(shop.state().records[0].ask, 0);
  await dialogClick(a, 'withdrawToken');
  await dialogClick(a, 'execute-change');
  await action(sheet, 'depositToken').waitFor();
  assert.equal(shop.state().records[0].external, true);
  await dialogClick(a, 'gift');
  await sheet.locator('select').selectOption(recipient);
  await submit(a);
  await title(a, 'Confirm transfer');
  assert.notEqual(shop.state().records[0].externalOwner, recipient);
  await dialogClick(a, 'confirm-gift');
  await title(a, 'Transfer complete');
  assert.equal(shop.state().records[0].externalOwner, recipient);
  await closeDialog(a);
  await click(b, 'collection');
  await click(b, 'manage');
  await dialogClick(b, 'depositToken');
  await dialogClick(b, 'execute-change');
  await action(modal(b), 'withdrawToken').waitFor();
  assert.equal(shop.state().records[0].owner, recipient);
  assert.equal(shop.state().records[0].external, false);
  await closeDialog(b);
  await click(a, 'profile');
  await dialogClick(a, 'bank');
  await sheet.locator('#cash-amount').fill('0.01');
  await submit(a);
  await sheet.getByRole('alert').waitFor();
  assert.equal(shop.state().players[1].wallet, 0);
  await sheet.locator('#cash-amount').fill('100');
  await submit(a);
  await title(a, 'Transfer complete');
  assert.equal(shop.state().players[1].wallet, 1000000);
  await dialogClick(a, 'bank');
  await sheet.locator('[data-direction=deposit]').click();
  await submit(a);
  await title(a, 'Transfer complete');
  assert.equal(shop.state().players[1].wallet, 0);
  assert.equal(shop.state().players[1].balance, 25600);
  await closeDialog(a);
  await click(a, 'collection');
  await a.getByText('Pick your first record').waitFor();
  assert.equal(shop.state().trades, 1);
});

test('inspect exact sample, recompute a quote, verify in-browser, replay off-thread and download JSON', async (t) => {
  const { page: p, shop } = await openStore(t, {
    context: { viewport: { width: 360, height: 700 } },
  });
  const dialog = modal(p);
  await click(p, 'how');
  await dialog.locator('#price-lab').fill('64');
  assert.match(await dialog.locator('output b').innerText(), /^64/);
  await closeDialog(p);
  await click(p, 'info');
  await dialog.locator('#sample').fill('15');
  const r = shop.state().records[0];
  assert.equal(
    await dialog.locator('.sample-price').innerText(),
    '$' + (r.prices[15] / 1e8).toFixed(8),
  );
  await dialogClick(p, 'receipt');
  await dialog.getByText('Signatures verified').waitFor();
  await dialogClick(p, 'replay');
  await dialog.getByText('Local replay matched').waitFor();
  const [download] = await Promise.all([p.waitForEvent('download'), dialogClick(p, 'save-receipt')]);
  const { readFile } = await import('node:fs/promises');
  const env = JSON.parse(await readFile(await download.path(), 'utf8'));
  assert.deepEqual(env, shop.storage.receipt(r.proof.press));
  await dialogClick(p, 'previous');
  await title(p, 'Record details');
  await p.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 360);
});
