import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { openStore, click, dialogClick, modal, title, startOfflineRound } from './browser.mjs';
import { Shop } from '../server/shop.mjs';
import { verifyReceipt } from '../server/verify.mjs';
import { customer, single, fakeClock } from './customer.mjs';
import { KEYS } from '../shared/rules.js';
import bs58 from 'bs58';
import { sampleReply } from './reply.mjs';
import { screenReview } from './screen.mjs';
import { readMusic } from '../web/sleeve-file.js';
import { readChallenge } from '../web/challenge.js';
import { openEdition } from '../web/edition.js';
import { houseCatalog } from '../scripts/arcade.mjs';
import { openPractice } from '../web/arcade-link.js';

async function download(p, button) {
  const [item] = await Promise.all([p.waitForEvent('download'), button.click()]);
  assert.equal(await item.failure(), null);
  return { name: item.suggestedFilename(), bytes: await readFile(await item.path()) };
}

test('downloaded duet plays both sides, verifies, exports music and plays a new jam without a server', async (t) => {
  const time = fakeClock();
  const shop = new Shop({ stock: single, now: () => time.ms });
  const a = customer(shop),
    b = customer(shop);
  a.act('join');
  b.act('join');
  a.perform(time, 1, 40);
  a.act('finish', { mode: 1 }, 1);
  b.perform(time, 1, 32);
  b.act('buy', { played: true, expected: 8600 }, 1);
  const rec = b.record(1);
  const { page: p, browser } = await openStore(t, { shop, query: '?record=1' });
  await click(p, 'info');
  await dialogClick(p, 'export');
  await title(p, 'Download music');
  const player = await download(p, modal(p).locator('[data-do=save-player]'));
  assert.equal(player.name, 'BTA-001-Afterglow.html');
  const storeAudio = await download(p, modal(p).locator('[data-side=b][data-do=save-wav]'));
  const storeScore = await download(p, modal(p).locator('[data-side=b][data-do=save-midi]'));
  assert.equal(storeAudio.bytes.length, 3_072_044);
  assert.equal(storeScore.bytes.toString('ascii', 0, 4), 'MThd');
  const dir = await mkdtemp(join(tmpdir(), 'offline-record-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const src = join(dir, player.name),
    bad = join(dir, 'altered.html');
  await writeFile(src, player.bytes);
  const original = player.bytes.toString('utf8');
  // The bundled Ed25519 library contains key generation functions. Check
  // the actual JSON payload and key bytes, not identifiers in library code.
  const payload = original.split('id="pressing">')[1].split('</script>')[0];
  assert.doesNotMatch(payload, /privateKey|secretKey|keypair/i);
  assert.ok(!original.includes('127.0.0.1'));
  for (const key of [a.pair, b.pair, shop.storage.operator]) {
    for (const portion of [key.secretKey, key.secretKey.subarray(0, 32)]) {
      assert.ok(!original.includes(Buffer.from(portion).toString('base64')));
      assert.ok(!original.includes(bs58.encode(portion)));
      assert.ok(!original.includes(Buffer.from(portion).toString('hex')));
      assert.ok(!original.includes([...portion].join(',')));
    }
  }
  await writeFile(bad, original.replace(rec.proof.backing, '1'.repeat(rec.proof.backing.length)));
  const offline = await browser.newContext({
    offline: true,
    hasTouch: true,
    viewport: { width: 320, height: 640 },
  });
  const requests = [],
    errors = [];
  const q = await offline.newPage();
  q.on('request', (r) => {
    if (!r.url().startsWith('file:') && !r.url().startsWith('blob:')) requests.push(r.url());
  });
  q.on('pageerror', (e) => errors.push(e.message));
  q.setDefaultTimeout(4400);
  await q.goto(pathToFileURL(bad).href + '#challenge');
  await q.locator('.blocked').waitFor();
  assert.equal(await q.locator('.ready-card').count(), 0);
  await q.goto(pathToFileURL(src).href + '#challenge');
  await q.locator('.ready-card').waitFor();
  assert.match(await q.locator('.ready-card h2').innerText(), /^(Beat|Match) .+ cr$/);
  const rehearsalTime = await startOfflineRound(q, () => click(q, 'practice'), 'practice');
  assert.equal(await q.locator('[data-rival-price]').count(), 0);
  for (let i = 0; i < 8; i++) {
    await delay(Math.max(0, rehearsalTime + i * 500 - Date.now()));
    await q.keyboard.press(KEYS[rec.lanes[i]].toLowerCase());
  }
  await q
    .locator('.ready-card')
    .getByText(/of 8 hits in practice/)
    .waitFor();
  assert.match(await q.locator('.ready-card h2').innerText(), /Beat 86 cr/);
  assert.match(await q.locator('[data-rival-price]').innerText(), /108 cr/);
  assert.equal(await q.locator('[data-side=jam]').count(), 0);
  await click(q.locator('#stage'), 'leave');
  await q.locator('.copy-shell').waitFor();
  assert.equal(await q.locator('h1').innerText(), 'Afterglow');
  assert.equal(await q.locator('[data-voices] .voice-row').count(), 2);
  assert.equal(await q.evaluate(() => document.body.scrollWidth), 320);
  await click(q, 'toggle');
  await q.waitForFunction(() => document.getElementById('seek').valueAsNumber > 0.18);
  await q.locator('[data-side=a]').click();
  await q.locator('[data-side=b]').click();
  await q.locator('.copy-toggle[aria-label=Pause]').waitFor();
  await click(q, 'toggle');
  const wave = await download(q, q.locator('[data-do=wav]'));
  const score = await download(q, q.locator('[data-do=mid]'));
  assert.equal(Buffer.compare(storeAudio.bytes, wave.bytes), 0);
  assert.equal(Buffer.compare(storeScore.bytes, score.bytes), 0);
  await q.getByRole('button', { name: 'Play Helper', exact: true }).click();
  await q.locator('.copy-toggle[aria-label=Pause]').waitFor();
  await q.locator('.solo-now').getByText('Solo · Helper').waitFor();
  assert.equal(await q.locator('[data-part-label]').innerText(), 'Side B · Helper');
  assert.match(await q.locator('.sale-story .story-paid').innerText(), /86/);
  await q.locator('.sale-story [data-do=challenge]').waitFor();
  assert.match(await q.locator('[data-mix-label]').innerText(), /Side B · Helper/);
  const partnerMidi = await download(q, q.locator('[data-do=mid]'));
  assert.equal(partnerMidi.name, 'BTA-001-Afterglow-Side-B-Reply.mid');
  assert.ok(partnerMidi.bytes.includes('Side B - Reply'));
  assert.ok(!partnerMidi.bytes.includes('Bass'));
  await q.locator('[data-stem=lead]').click();
  await q.getByRole('button', { name: 'Pause Buyer', exact: true }).waitFor();
  const leadWave = await download(q, q.locator('[data-do=wav]'));
  assert.equal(leadWave.name, 'BTA-001-Afterglow-Side-B-Lead.wav');
  assert.equal(leadWave.bytes.length, wave.bytes.length);
  assert.notEqual(Buffer.compare(leadWave.bytes, wave.bytes), 0);
  await click(q, 'full-mix');
  await q.locator('.solo-now').waitFor({ state: 'hidden' });
  assert.equal(await q.locator('[data-part-label]').innerText(), 'Side B · Full mix');
  assert.equal(await q.locator('.sale-story .story-split b').count(), 2);
  await q.locator('.copy-toggle[aria-label=Pause]').waitFor();
  await click(q, 'toggle');
  await q.locator('#evidence summary').click();
  const receipt = await download(q, q.locator('[data-receipt="' + rec.proof.lead + '"]'));
  assert.equal(
    verifyReceipt(JSON.parse(receipt.bytes.toString('utf8')), shop.authority).payment,
    8600,
  );
  await click(q, 'jam');
  await q.locator('.ready-card').waitFor();
  const start = await startOfflineRound(q, () => q.keyboard.press('Space'));
  for (let i = 0; i < 12; i++) {
    await delay(Math.max(0, start + 500 * i - Date.now()));
    await q.keyboard.press(KEYS[rec.lanes[i]].toLowerCase());
  }
  await q.locator('[data-outcome]:visible').waitFor({ timeout: 13000 });
  await q.locator('.copy-jam [data-spotlight]').click();
  await q.locator('.album-sheet [data-lp=toggle] .icon-pause').waitFor();
  assert.equal(await q.locator('[data-musician=lead] .album-player').textContent(), 'You');
  assert.match(await q.locator('.album-version').textContent(), /Practice · Duet/);
  assert.ok(Number(await q.locator('[data-lp=seek]').inputValue()) >= 96);
  await q.keyboard.press('Escape');
  const jam = await download(q, q.locator('[data-do=mid]'));
  assert.equal(jam.name, 'BTA-001-Afterglow-My-Jam.mid');
  assert.notEqual(Buffer.compare(jam.bytes, score.bytes), 0);
  const files = await sampleReply(q);
  const input = q.locator('#open-sleeve');
  await input.setInputFiles(files.invalid);
  await q
    .locator('#toast')
    .getByText(/Invalid practice take/)
    .waitFor();
  assert.equal(await q.locator('.friend-invite').count(), 0);
  assert.equal(await q.locator('[data-side=jam][aria-pressed=true]').count(), 1);
  await input.setInputFiles(files.valid);
  await q.locator('[data-side=friend][aria-pressed=true]').waitFor();
  await q.getByRole('button', { name: 'Match 64 cr' }).click();
  await q.locator('.ready-card').waitFor();
  const replyStart = await startOfflineRound(q, () => q.keyboard.press('Space'));
  for (let i = 0; i < 10; i++) {
    await delay(Math.max(0, replyStart + 500 * i - Date.now()));
    await q.keyboard.press(KEYS[rec.lanes[i]].toLowerCase());
  }
  await q
    .locator('[data-race-result]')
    .getByText(/above the challenge/)
    .waitFor({ timeout: 15000 });
  const recap = q.locator('.race-replay');
  await recap.getByRole('button', { name: 'Pause your race' }).click();
  await recap.getByRole('slider').fill('32');
  assert.equal(await recap.locator('[data-their-price]').innerText(), '64 cr');
  assert.match(await recap.getByRole('slider').getAttribute('aria-valuetext'), /Friend 64 cr/);
  const audit = screenReview(q, t);
  await audit.check('offline race replay');
  audit.finish();
  assert.equal(await q.evaluate(() => document.body.scrollWidth), 320);
  const png = await download(q, q.locator('[data-do=save-challenge]'));
  const exported = readMusic(png.bytes);
  assert.deepEqual(exported.edition, files.edition);
  assert.equal(exported.cover, files.cover);
  assert.deepEqual(Object.keys(exported.challenge).sort(), ['format', 'mint', 'notes', 'sale']);
  const verified = await openEdition(exported.edition, shop.authority);
  const answer = readChallenge(exported.edition, verified, exported.challenge);
  assert.ok(answer.points > 0 && answer.points <= 20);
  const code = await q.locator('[data-race-result] [data-invite-text]').inputValue();
  assert.match(code, /^#race=v1\./);
  const practice = openPractice(code, houseCatalog());
  assert.equal(practice.turn, 2);
  assert.equal(practice.record.run.points, answer.points);
  assert.deepEqual(practice.record.run.notes, exported.challenge.notes);
  assert.deepEqual(practice.record.assist.notes, rec.backing.notes);
  assert.equal(verified.story.quote.total, 8600);
  await q.locator('[data-side=b]').click();
  await q.locator('.race-ticket [data-spotlight]').click();
  await q.locator('.album-sheet [data-lp=toggle] .icon-pause').waitFor();
  assert.match(await q.locator('.album-version').textContent(), /Practice · Duet/);
  assert.equal(
    await q.locator('[data-musician=lead] .album-points').textContent(),
    answer.notes.filter(Boolean).length + ' notes',
  );
  await q.keyboard.press('Escape');
  await q.locator('[data-side=b][aria-pressed=true]').waitFor();
  await input.setInputFiles({ name: png.name, mimeType: 'image/png', buffer: png.bytes });
  await q.locator('.friend-invite').getByText(answer.label, { exact: true }).waitFor();
  await q.locator('[data-side=b]').click();
  const originalMidi = await download(q, q.locator('[data-do=mid]'));
  assert.equal(Buffer.compare(originalMidi.bytes, score.bytes), 0);
  assert.equal(b.record(1).revision, rec.revision);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  await offline.close();
});

test('the PNG passes from a different shop to the local player without uploading data', async (t) => {
  const { page: p, shop } = await openStore(t, {
    context: { viewport: { width: 375, height: 712 } },
  });
  await click(p, 'info');
  await dialogClick(p, 'export');
  const png = await download(p, modal(p).locator('[data-do=save-png]'));
  assert.equal(png.name, 'BTA-001-Afterglow.png');
  const packet = readMusic(png.bytes);
  assert.equal(
    (await openEdition(packet.edition, shop.authority)).r.mint,
    shop.state().records[0].mint,
  );
  const q = (await openStore(t, { context: { viewport: { width: 390, height: 844 } } })).page;
  const writes = [];
  q.on('request', (r) => {
    if (r.method() !== 'GET') writes.push(r.url());
  });
  await click(q, 'collection');
  await click(q, 'open-png');
  const frame = q.frameLocator('#record-drop iframe');
  await frame.locator('.open-empty').waitFor();
  const send = async (bytes) =>
    frame
      .locator('#open-sleeve')
      .setInputFiles({ name: png.name, mimeType: 'image/png', buffer: bytes });
  await send(Buffer.from('not an image'));
  await frame
    .locator('#toast')
    .getByText(/Choose a Beat the Ask/)
    .waitFor();
  await send(png.bytes);
  await frame.locator('.copy-player').getByText('Afterglow').waitFor();
  await frame.locator('[data-do=toggle]').click();
  await frame.locator('.copy-toggle[aria-label=Pause]').waitFor();
  await q.keyboard.press('Escape');
  await q.locator('#record-drop').waitFor({ state: 'hidden' });
  assert.deepEqual(writes, []);
  assert.equal(shop.state().players.length, 0);
});

test('a direct buy preserves the helper and the split without inventing a buyer performance', async (t) => {
  const time = fakeClock();
  const shop = new Shop({ stock: single, now: () => time.ms });
  const a = customer(shop),
    b = customer(shop);
  a.act('join');
  b.act('join');
  a.perform(time, 1, 40);
  a.act('finish', { mode: 1 }, 1);
  b.act('buy', { played: false, expected: 10800 }, 1);
  const event = shop.state().eventId;
  const { page: p } = await openStore(t, { shop, query: '?record=1' });
  await click(p, 'info');
  await dialogClick(p, 'export');
  const png = await download(p, modal(p).locator('[data-do=save-png]'));
  const data = readMusic(png.bytes);
  const copy = await openEdition(data.edition, shop.authority);
  assert.equal(copy.story, null);
  assert.equal(copy.r.lead.player, a.actor);
  assert.equal(copy.r.sale.reward, 200);
  assert.equal(copy.r.sale.buyer, b.actor);
  await p.goto(new URL('/example.html', p.url()).href);
  await p.locator('.sale-story').waitFor();
  await p.setViewportSize({ width: 320, height: 680 });
  await p
    .locator('#open-sleeve')
    .setInputFiles({ name: png.name, mimeType: 'image/png', buffer: png.bytes });
  await p.getByRole('heading', { name: 'The recorded purchase' }).waitFor();
  assert.equal(await p.locator('.story-actions').count(), 0);
  assert.equal(await p.locator('[data-stem=reply]').count(), 0);
  assert.equal(await p.locator('[data-stem=lead]').innerText(), 'Lead');
  assert.match(await p.locator('.story-paid').innerText(), /108/);
  assert.match(await p.locator('.story-split').innerText(), /Seller\s+106 cr\s+Helper\s+2 cr/);
  await click(p, 'full-record');
  await p.locator('.album-sheet [data-lp=toggle] .icon-pause').waitFor();
  assert.equal(await p.locator('[data-musician=lead] .album-player').textContent(), 'Lead');
  assert.doesNotMatch(await p.locator('.album-sheet').innerText(), /Buyer|Paid/);
  await p.keyboard.press('Escape');
  await click(p, 'toggle');
  await p.locator('.copy-toggle[aria-label=Pause]').waitFor();
  await p.locator('#evidence summary').click();
  await p.getByText('Paid 108 cr · Seller 106 cr · Helper 2 cr').waitFor();
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320);
  assert.equal(shop.state().eventId, event);
});
