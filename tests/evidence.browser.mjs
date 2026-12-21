import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from './browser.mjs';
import { screenReview } from './screen.mjs';

test('the devnet ledger links the longest confirmation and a keyboard-selected bar to their signed keys', async (t) => {
  const { page: p, url, shop } = await openStore(t, { timeout: 11000 });
  const initial = shop.state().eventId;
  await p.goto(url + '/devnet.html#proof');
  const proof = p.locator('#evidence[open]');
  await proof.locator('.sale-audit').waitFor();
  assert.equal(await proof.locator('.audit-bars button').count(), 64);
  assert.equal(await proof.locator('.audit-bars [tabindex="0"]').count(), 2);
  assert.deepEqual(await proof.locator('.audit-facts b').allTextContents(), [
    '36.93 ms',
    '99.16 ms',
    '308.78 ms',
  ]);
  assert.deepEqual(await proof.locator('tfoot td').allTextContents(), ['868', '868', '0']);
  const audit = screenReview(p, t);
  await audit.check('devnet balance and timing evidence');
  const slow = proof.locator('.audit-slowest');
  await slow.click();
  const inspector = p.locator('#modal[open]');
  await inspector.getByText('Helper · Beat 22 / 32').waitFor();
  assert.match(await inspector.locator('[data-proof-note]').innerText(), /K · Perfect/);
  await inspector.getByText('308.78 ms').waitFor();
  await inspector.getByText('15 ms late').waitFor();
  await inspector.getByText('Solana devnet · Whole sale').waitFor();
  await inspector.getByText('85 + 1 cr').waitFor();
  await p.keyboard.press('Escape');
  await slow.locator('..').waitFor();
  const row = proof.locator('.audit-bars').last();
  await row.locator('button').first().focus();
  await p.keyboard.press('End');
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('Enter');
  await inspector.getByText('Buyer · Beat 31 / 32').waitFor();
  await p.keyboard.press('Escape');
  for (const width of [320, 360, 390, 480, 580, 712, 844, 976, 1160, 1280, 1440]) {
    await p.setViewportSize({ width, height: 780 });
    const [w, min, overflow] = await p.evaluate(() => [
      document.documentElement.scrollWidth,
      Math.min(
        ...[...document.querySelectorAll('.audit-bars button')].map(
          (n) => n.getBoundingClientRect().width,
        ),
      ),
      Math.max(
        ...[
          ...document.querySelectorAll(
            '.sale-audit,.audit-scroll,.audit-line,.audit-facts,.audit-book',
          ),
        ].map((n) => n.scrollWidth - n.clientWidth),
      ),
    ]);
    assert.equal(w, width);
    assert.ok(min >= 24, 'tap target ' + min + 'px on ' + width);
    assert.equal(overflow, 0, 'unexpected clipping at ' + width);
  }
  await p.setViewportSize({ width: 320, height: 640 });
  await audit.check('small-screen devnet evidence');
  audit.finish();
  await proof.locator('[data-longest]').click();
  await inspector.getByText('Helper · Beat 22 / 32').waitFor();
  await inspector.locator('[data-do=hear-tap]').click();
  await p.locator('[data-side=pass][aria-pressed=true]').waitFor();
  await p.waitForFunction(() => document.querySelector('#seek').valueAsNumber >= 10.5);
  await p.locator('.copy-toggle:focus').waitFor();
  for (const selector of ['.copy-toggle', '.replay-taps', '.proof-cue']) {
    const box = await p.locator(selector).boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= p.viewportSize().height, selector);
  }
  assert.equal(shop.state().eventId, initial);
});
