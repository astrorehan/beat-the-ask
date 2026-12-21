import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import { Shop } from '../server/shop.mjs';
import { customer, fakeClock, single } from './customer.mjs';
import { openStore, click, modal, dialogClick, title, closeDialog } from './browser.mjs';
import { screenReview } from './screen.mjs';

test('the live floor follows rollup inputs, hands off the turn and replays the original sale across owners', async (t) => {
  const time = fakeClock(),
    shop = new Shop({ stock: single, now: () => time.ms });
  const { page: p } = await openStore(t, { shop, timeout: 10000 });
  const { check, finish } = screenReview(p, t);
  const a = customer(shop),
    b = customer(shop);
  for (const user of [a, b]) user.act('join');
  const shot = async (name) => {
    const rect = await p.evaluate(() => {
      const sheet = document.querySelector('#modal');
      return [
        document.documentElement.scrollWidth - window.innerWidth,
        sheet.scrollWidth - sheet.clientWidth,
      ];
    });
    assert.deepEqual(rect, [0, 0], name);
    if (process.env.BTA_TEST_SHOTS)
      await p.screenshot({ path: join(process.env.BTA_TEST_SHOTS, name + '.png') });
  };
  await p.setViewportSize({ width: 390, height: 844 });
  await click(p, 'market-floor');
  const panel = modal(p);
  await panel.getByText('0 players live').waitFor();
  await check('quiet floor');
  await shot('quiet');
  const [watcher] = await Promise.all([
    p.waitForEvent('popup'),
    panel.locator('.floor-invite a').click(),
  ]);
  await title(watcher, 'Market floor');
  await modal(watcher)
    .getByText(/Waiting for a round/)
    .waitFor();
  assert.equal(new URL(watcher.url()).searchParams.get('guest'), '2');
  assert.equal(shop.state().players.length, 2);
  await watcher.close();
  a.perform(time, 1, 40);
  await panel.getByText('1 player live').waitFor();
  await panel.locator('[data-signed]').getByText('20').waitFor();
  assert.equal(await panel.locator('.perfect').count(), 20);
  assert.equal(await panel.locator('[data-offer]').textContent(), '88 cr');
  assert.match(await panel.locator('.air-digits').innerText(), /Public 128 cr/);
  await check('live floor');
  await shot('open-round');
  await dialogClick(p, 'floor-watch');
  await p.locator('[data-state=watch]').waitFor();
  assert.equal(await p.locator('.pad:disabled').count(), 4);
  a.act('finish', { mode: 1 }, 1);
  await p.locator('[data-state=handoff]').waitFor();
  await p.getByRole('heading', { name: 'Your turn' }).waitFor();
  await click(p.locator('#stage'), 'leave');
  await click(p, 'market-floor');
  await panel.getByText('108 cr', { exact: true }).waitFor();
  await check('open pass');
  await shot('pass');
  await dialogClick(p, 'floor-play');
  await p.locator('[data-state=ready]').waitFor();
  await click(p.locator('#stage'), 'leave');
  b.perform(time, 1, 32);
  b.act('buy', { played: true, expected: 8600 }, 1);
  b.act('withdrawToken', {}, 1);
  b.act('sendToken', { recipient: a.actor }, 1);
  a.act('depositToken', {}, 1);
  a.act('list', { ask: 12000, minimum: 5600 }, 1);
  b.act('buy', { played: false, expected: 12000 }, 1);
  b.perform(time, 1, 19);
  b.act('finish', { mode: 2 }, 1);
  await click(p, 'market-floor');
  await panel.getByText('Bought for 120 cr').waitFor();
  await check('recent sales');
  await shot('activity');
  const before = shop.eventId;
  await dialogClick(p, 'record-story');
  await title(p, 'Record story');
  await panel.locator('.life-list').waitFor();
  assert.equal(await panel.locator('.life-entry').count(), 6);
  assert.match(
    await panel.locator('.life-summary').textContent(),
    /2 sales.*3 owner changes.*1 wallet transfer/,
  );
  await panel.getByText('Same duet on Side B', { exact: false }).waitFor();
  await check('record story');
  await dialogClick(p, 'price-history');
  await title(p, 'Price history');
  await panel.locator('.sale-curve').waitFor();
  assert.equal(await panel.locator('.sale-curve li').count(), 2);
  await panel.getByText('+39.53% since first sale').waitFor();
  await panel.getByText('Side B · 2 musicians').waitFor();
  await check('verified sale history');
  await dialogClick(p, 'edition-ab');
  await panel.getByText(/Original · Beats/).waitFor();
  await panel.getByText(/Now · Beats/).waitFor();
  await dialogClick(p, 'previous');
  await shot('story');
  await p.setViewportSize({ width: 320, height: 600 });
  await shot('story-narrow');
  await dialogClick(p, 'earlier-steps');
  await panel.getByRole('heading', { name: /bought it for 86 cr/ }).waitFor();
  await shot('birth');
  await check('earlier sales and takes');
  await dialogClick(p, 'receipt');
  await panel.getByText('Signatures verified').waitFor();
  await dialogClick(p, 'previous');
  await dialogClick(p, 'hear-step');
  await p.locator('.album-sheet[open] [data-lp=toggle] .icon-pause').waitFor();
  await p.waitForFunction(
    () => document.querySelector('.album-sheet [data-lp=seek]')?.valueAsNumber > 1,
  );
  await p.keyboard.press('Escape');
  await panel.locator('.life-list').waitFor();
  await dialogClick(p, 'previous');
  await panel.getByRole('heading', { name: /recorded Side B/ }).waitFor();
  await closeDialog(p);
  assert.equal(shop.eventId, before);
  finish();
});
