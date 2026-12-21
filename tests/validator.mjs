// npm run test:validator — takes about one minute, with two real-time songs.
// Uses only local test lamports. Requires Linux x64, curl and tar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { writeFile } from 'node:fs/promises';
import {
  AccountLayout,
  MintLayout,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { startStack } from '../scripts/localnet/stack.mjs';
import { RpcShop } from '../server/rpc/shop.mjs';
import { verifyReceipt } from '../server/verify.mjs';
import { BASE, ER } from '../server/runtime.mjs';
import { key } from '../server/codec.mjs';
import { latencyStats } from '../shared/metrics.js';
import { BEAT, LENGTH, price, credits } from '../shared/rules.js';
import { customer } from './customer.mjs';
import { collectEdition, openEdition } from '../web/edition.js';
import { storyPage } from '../web/lineage.js';

// Query fresh base accounts at each transition. The record beneficiary
// is authoritative while escrow holds the unit. Once withdrawn, the SPL
// token account identifies the holder, even after a direct wallet transfer.
async function custody(shop, item, guests, expected) {
  const owners = [item.address, ...guests];
  const mint = key(item.mint);
  const accounts = owners.map((who) => getAssociatedTokenAddressSync(mint, key(who), true));
  assert.equal(accounts[0].toBase58(), item.custody);
  const [mintAccount, ...rows] = await shop.rt.read(BASE, [mint, ...accounts]);
  const token = TOKEN_PROGRAM_ID.toBase58();
  assert.equal(mintAccount.owner, token);
  const edition = MintLayout.decode(mintAccount.data);
  assert.ok(edition.isInitialized);
  assert.equal(edition.supply, 1n);
  assert.equal(edition.decimals, 0);
  assert.equal(edition.mintAuthorityOption, 0);
  assert.equal(edition.freezeAuthorityOption, 0);
  const amounts = rows.map((row, i) => {
    if (!row && i > 0) return 0;
    assert.equal(row.owner, token);
    const holding = AccountLayout.decode(row.data);
    assert.equal(holding.mint.toBase58(), item.mint);
    assert.equal(holding.owner.toBase58(), owners[i]);
    assert.equal(holding.state, 1);
    assert.equal(holding.delegateOption, 0);
    assert.equal(holding.closeAuthorityOption, 0);
    assert.equal(holding.isNativeOption, 0);
    return Number(holding.amount);
  });
  assert.equal(
    amounts.reduce((sum, n) => sum + n, 0),
    1,
  );
  assert.deepEqual(amounts, expected);
  assert.equal(shop.read(item, BASE).external, !amounts[0]);
  return amounts;
}

test('Surfpool and MagicBlock ER · two signed takes, base settlement, SPL transfer and resale', async (t) => {
  const stack = await startStack();
  t.after(() => stack.stop());
  const shop = await RpcShop.open(stack);
  assert.equal(shop.state().records.length, 8);
  const a = customer(shop),
    b = customer(shop);
  const item = shop.entry(1);
  const custodyLog = [];
  const transfers = [];
  const locate = async (action, expected) => {
    const amounts = await custody(shop, item, [b.actor, a.actor], expected);
    custodyLog.push(action.padEnd(12) + amounts.join('   '));
  };
  await locate('Listed', [1, 0, 0]);
  const timings = [];
  const signatures = new Set();
  async function act(user, action, params = {}, serial = null) {
    const actor = user.actor;
    if (serial) params = { ...params, revision: user.record(serial).revision };
    const intent = { action, params, serial, actor };
    const state = shop.state();
    const proposal = await shop.prepare(intent);
    const signed = user.signIntent({ intent, state, proposal });
    const result = await shop.complete(signed);
    assert.ok(result.tx.slot > 0);
    assert.equal(result.tx.cluster, 'local-rpc');
    assert.ok(!signatures.has(result.tx.signature));
    signatures.add(result.tx.signature);
    if (result.receipt) {
      const envelope = shop.storage.receipt(result.receipt);
      const check = verifyReceipt(envelope, shop.authority);
      assert.equal(check.action, action);
      if (serial === 1 && (transfers.length || action === 'withdrawToken')) transfers.push(envelope);
      if (envelope.payload.settlement) {
        const landed = envelope.payload.settlement.observedBase;
        assert.ok(landed?.slot);
      }
    }
    return result;
  }
  async function take(user, phrase) {
    const hits = 4 * phrase.filter(Boolean).length;
    const { record } = await act(user, 'start', {}, 1);
    const { startsAt } = record.run;
    // Probe an impossible beat during count-in. A rejected signature must
    // not consume the last note or cause a server error in the RPC room.
    if (user === a) {
      await assert.rejects(
        shop.tap(user.tap(record, 31, record.lanes[31])),
        (e) => e.code === 'Timing' && e.status === 409,
      );
      assert.equal(user.record(1).run.attempted, 0);
    }
    for (let index = 0; index < 32; index++) {
      // Script complementary parts across all eight bars. Inputs are
      // clocked by the validators at normal speed, with a little syncopation.
      const lane = (record.lanes[index] + (phrase[index % 8] ? 0 : 1)) % 4;
      const signed = user.tap(record, index, lane);
      const feel = [-7, 12, -10, 14, -8, 17, -4, 10][index % 8];
      await delay(Math.max(0, startsAt + index * BEAT + feel - Date.now()));
      const result = await shop.tap(signed);
      assert.equal(result.tx.target, ER);
      assert.equal(result.tx.networkFee, 0);
      timings.push(result.tx.rpcMs);
    }
    await delay(Math.max(0, startsAt + LENGTH - Date.now()));
    const score = user.record(1).run.points;
    assert.ok(score >= hits * 2 - 2 && score <= hits * 2, 'Local host could not sustain the rhythm.');
    return score;
  }
  await act(a, 'join');
  await act(b, 'join');
  const helper = await take(a, [1, 0, 1, 1, 0, 1, 0, 1]);
  const pass = await act(a, 'finish', { mode: 1 }, 1);
  assert.equal(pass.record.assist.points, helper);
  const lead = await take(b, [1, 1, 0, 0, 1, 0, 1, 0]);
  const quote = price(12800, 6400, helper, lead);
  const sale = await act(b, 'buy', { played: true, expected: quote.total }, 1);
  assert.equal(sale.record.backing.player, a.actor);
  assert.equal(sale.record.lead.player, b.actor);
  assert.equal(shop.read(item, BASE).owner, b.actor);
  assert.deepEqual(shop.read(item, ER), shop.read(item, BASE));
  assert.deepEqual(shop.market(ER), shop.market(BASE));
  assert.equal(a.balance(), 38400 + quote.helper);
  assert.equal(b.balance(), 38400 - quote.total);
  await locate('Sold to B', [1, 0, 0]);
  const original = shop.read(item);
  const copy = await collectEdition(
    { state: shop.state(), receipt: (id) => shop.storage.receipt(id) },
    sale.record,
  );
  assert.equal(copy.source.cluster, 'local-rpc');
  await act(b, 'withdrawToken', {}, 1);
  assert.equal(item.baseOnly, true);
  await locate('B withdraws', [0, 1, 0]);
  await act(b, 'sendToken', { recipient: a.actor }, 1);
  await locate('B sends A', [0, 0, 1]);
  assert.equal(item.externalOwner, a.actor);
  await assert.rejects(act(b, 'depositToken', {}, 1), { code: 'TokenOwner' });
  await act(a, 'depositToken', {}, 1);
  await locate('A returns', [1, 0, 0]);
  assert.equal(shop.read(item).owner, a.actor);
  for (const field of ['mint', 'lead', 'backing', 'lanes', 'prices', 'sale'])
    assert.deepEqual(shop.read(item)[field], original[field]);
  await act(a, 'list', { ask: 12000, minimum: 5600 }, 1);
  await act(b, 'buy', { played: false, expected: 12000 }, 1);
  assert.equal(shop.read(item).owner, b.actor);
  assert.equal(shop.read(item, BASE).owner, b.actor);
  await locate('B buys back', [1, 0, 0]);
  assert.equal(b.balance(), 38400 - quote.total - 12000);
  assert.equal(a.balance(), 38400 + quote.helper + 12000);
  assert.deepEqual(shop.read(item).lead, original.lead);
  assert.deepEqual(shop.read(item).backing, original.backing);
  await act(a, 'withdraw', { amount: 12000, nonce: 0 });
  assert.equal(a.balance(), 38400 + quote.helper);
  assert.equal(shop.wallet(a.actor), 1200000);
  await act(a, 'deposit', { amount: 12000, nonce: 1 });
  assert.equal(a.balance(), 38400 + quote.helper + 12000);
  assert.equal(shop.wallet(a.actor), 0);
  assert.equal(shop.read(item).trades, 2);
  assert.ok(shop.audit());
  // Verify that the same signed links the browser follows survive the
  // move to the base layer, wallet transfer and second delegation.
  const room = { state: shop.state(), receipt: (id) => shop.storage.receipt(id) };
  const current = b.record(1);
  const recent = await storyPage(room, current);
  const earlier = await storyPage(room, current, recent.next);
  assert.deepEqual(
    [...recent.rows, ...earlier.rows].map((row) => row.kind),
    ['buy', 'list', 'depositToken', 'sendToken', 'withdrawToken', 'buy', 'pass', 'press_archive'],
  );
  assert.equal(earlier.next, null);
  assert.equal(recent.rows[3].recipient, a.actor);
  assert.equal(recent.rows[0].record.sale.price, 12000);
  assert.equal(recent.rows[0].changed, false);
  assert.equal(recent.rows[5].id, sale.receipt);
  const replay = await openEdition(await collectEdition(room, recent.rows[5].record), shop.authority);
  assert.equal(replay.story.sale.price, quote.total);
  assert.deepEqual(replay.r.lead, original.lead);
  assert.deepEqual(replay.r.backing, original.backing);
  // Optional, explicit fixture export. No operator or guest signing material.
  const trail = { format: 'bta.custody.v1', edition: copy, transfers };
  assert.deepEqual(
    transfers.map((entry) => entry.payload.action),
    ['withdrawToken', 'sendToken', 'depositToken', 'list', 'buy'],
  );
  for (const [file, data] of [
    [process.env.BTA_SAMPLE_FILE, copy],
    [process.env.BTA_CUSTODY_FILE, trail],
  ]) {
    if (!file) continue;
    const json = JSON.stringify(data);
    assert.doesNotMatch(json, /privateKey|secretKey|keypair/i);
    for (const pair of [a.pair, b.pair, shop.storage.operator]) {
      assert.ok(!json.includes(Buffer.from(pair.secretKey.subarray(0, 32)).toString('base64')));
      assert.ok(!json.includes([...pair.secretKey.subarray(0, 32)].join(',')));
    }
    await writeFile(file, json + '\n', { flag: 'wx' });
    t.diagnostic('Public ' + data.format + ' saved to ' + file);
    t.diagnostic('Store public key ' + shop.authority);
  }
  const { count, median, p95, worst } = latencyStats(timings);
  assert.equal(count, 64);
  t.diagnostic(
    'Local base SPL mint ' +
      item.mint +
      ' · supply 1 · decimals 0 · mint and freeze authorities removed.',
  );
  t.diagnostic('Unit balances in escrow, buyer B, helper A');
  for (const row of custodyLog) t.diagnostic(row);
  t.diagnostic('Two sales, one edition. Both takes survived the transfer, return and resale.');
  t.diagnostic(
    '64 signed tap RPCs · median ' +
      median +
      ' ms · p95 ' +
      p95 +
      ' ms · worst ' +
      worst +
      ' ms · ' +
      credits(quote.total) +
      ' cr sale.',
  );
});
