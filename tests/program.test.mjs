import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Transaction, Ed25519Program } from '@solana/web3.js';
import { DELEGATION_PROGRAM_ID } from '@magicblock-labs/ephemeral-rollups-sdk';
import { chart, review, tapIntent, runUntil, price, LENGTH } from '../shared/rules.js';
import { ARCHIVES, PROGRAM, edition, FEEDS, ORACLE } from '../server/instructions.mjs';
import { BASE, ER } from '../server/runtime.mjs';
import { sandbox, signBytes } from './harness.mjs';

const rejects = (code) => (e) => e.code === code;
const str = (pair) => pair.publicKey.toBase58();
const checkBacking = (d, layer = ER) => {
  const book = d.book(layer);
  const account = d.runtime.get(d.contract.vault, BASE);
  assert.equal(
    book.members.reduce((sum, m) => sum + m.balance, 0),
    book.deposits,
  );
  assert.equal(account.lamports - d.runtime.rent(account.data.length), book.deposits * 100);
};

test('40-point pass and 32-point purchase settle three balances and cut two performances', () => {
  const d = sandbox(),
    a = d.join(),
    b = d.join(),
    m = d.press();
  const seller = d.runtime.operator;
  const before = d.member(seller).balance;
  const first = d.perform(a, m, 40);
  assert.equal(first.run.points, 40);
  d.play(a, m, 'finish', { revision: first.revision, mode: 1 });
  const shared = d.record(m);
  assert.equal(shared.assist.player, str(a));
  assert.equal(price(shared.ask, shared.minimum, shared.assist.points).publicPrice, 10800);
  assert.equal(d.member(a).balance, 38400);
  const second = d.perform(b, m, 32);
  const order = { revision: second.revision, played: true, expected: 8600 };
  assert.throws(() => d.play(b, m, 'buy', { ...order, expected: 8601 }), rejects('Quote'));
  assert.throws(() => d.play(a, m, 'buy', order), rejects('Player'));
  d.play(b, m, 'buy', order);
  assert.throws(() => d.play(b, m, 'buy', order), rejects('Revision'));
  const rec = d.record(m);
  assert.deepEqual(rec.sale, {
    seller: str(seller),
    buyer: str(b),
    helper: str(a),
    when: d.now,
    original: 12800,
    minimum: 6400,
    price: 8600,
    reward: 100,
    score: 32,
    assistance: 40,
  });
  assert.equal(rec.owner, str(b));
  assert.equal(rec.lead.player, str(b));
  assert.equal(rec.backing.player, str(a));
  assert.deepEqual(rec.prices, ARCHIVES[0].prices);
  assert.deepEqual(rec.lanes, chart(rec.prices));
  assert.equal(rec.ask, 0);
  assert.equal(rec.assist.player, null);
  assert.equal(d.member(b).balance, 29800);
  assert.equal(d.member(a).royalties, 100);
  assert.equal(d.member(a).balance, 38500);
  assert.equal(d.member(seller).balance, before + 8500);
  checkBacking(d);
  d.save('both', m);
  checkBacking(d, BASE);
  assert.deepEqual(d.record(m, BASE), rec);
  assert.deepEqual(d.book(BASE), d.book());
  const taps = d.txs.filter((t) => t.label === 'tap');
  assert.equal(taps.length, 36);
  for (const t of taps) {
    assert.equal(t.target, ER);
    assert.equal(t.payerChange, 0);
    const tx = Transaction.from(Buffer.from(t.bytes, 'base64'));
    assert.ok(tx.verifySignatures());
    assert.ok(tx.instructions[0].programId.equals(Ed25519Program.programId));
  }
});

test('direct sale, gift, resale, signed price protection and no self deal', () => {
  const d = sandbox(),
    a = d.join(),
    b = d.join(),
    m = d.press();
  const order = { revision: 1, expected: 12800, played: false };
  assert.throws(() => d.play(d.runtime.operator, m, 'buy', order), rejects('SelfTrade'));
  d.play(a, m, 'buy', order);
  assert.throws(() => d.play(b, m, 'buy', order), rejects('Revision'));
  assert.throws(
    () => d.play(b, m, 'list', { revision: 2, ask: 11000, minimum: 6500 }),
    rejects('Owner'),
  );
  assert.throws(
    () => d.play(a, m, 'list', { revision: 2, ask: 11000, minimum: 10900 }),
    rejects('Terms'),
  );
  assert.throws(
    () => d.play(a, m, 'list', { revision: 2, ask: 11001, minimum: 6500 }),
    rejects('Terms'),
  );
  d.play(a, m, 'list', { revision: 2, ask: 11000, minimum: 6500 });
  assert.throws(
    () => d.play(a, m, 'gift', { revision: 3, recipient: b.publicKey }),
    rejects('Listed'),
  );
  d.play(b, m, 'buy', { revision: 3, expected: 11000, played: false });
  assert.equal(d.record(m).owner, str(b));
  assert.equal(d.record(m).trades, 2);
  d.play(b, m, 'gift', { revision: 4, recipient: a.publicKey });
  assert.equal(d.record(m).owner, str(a));
  checkBacking(d);
});

test('abandonment, stale time, concurrent buyers and opt-in pass rights', () => {
  const d = sandbox(),
    a = d.join(),
    b = d.join(),
    m = d.press(),
    n = d.press(1);
  const first = d.start(a, m);
  assert.throws(() => d.start(b, m), rejects('Reserved'));
  assert.throws(() => d.start(a, n), rejects('Busy'));
  assert.throws(
    () => d.play(b, m, 'buy', { revision: 2, played: false, expected: 12800 }),
    rejects('Reserved'),
  );
  assert.throws(
    () => d.play(d.runtime.operator, m, 'list', { revision: 2, ask: 0, minimum: 0 }),
    rejects('Reserved'),
  );
  assert.throws(
    () => d.play(a, m, 'finish', { revision: 2, mode: 1 }, d.now + 9999),
    rejects('Clock'),
  );
  d.now = runUntil(first.run);
  const second = d.start(b, m);
  d.strike(b, m, second, 0);
  assert.throws(
    () => d.play(b, m, 'buy', { revision: 3, played: true, expected: 12600 }),
    rejects('Early'),
  );
  d.now = second.run.startsAt + LENGTH + 40000;
  assert.throws(
    () => d.play(b, m, 'buy', { revision: 3, played: true, expected: 12600 }),
    rejects('Expired'),
  );
  assert.equal(d.record(m).assist.points, 0);
  assert.equal(d.member(b).balance, 38400);
  const third = d.perform(a, m, 6);
  d.play(a, m, 'finish', { revision: third.revision, mode: 0 });
  assert.equal(d.record(m).ask, 12800);
  assert.equal(d.record(m).assist.points, 0);
  assert.equal(d.member(a).balance, 38400);
  d.start(b, m);
});

test('the player, exact record, revision, note and key are bound by Ed25519', () => {
  const d = sandbox(),
    a = d.join(),
    b = d.join(),
    m = d.press(),
    n = d.press(1);
  const r = d.start(a, m, 30),
    {
      revision,
      run: { startsAt },
    } = r;
  const params = { revision, startsAt, index: 0, lane: r.lanes[0] };
  const sign = (pair, mint) =>
    signBytes(
      pair,
      tapIntent(
        PROGRAM.toBytes(),
        edition(mint).address.toBytes(),
        revision,
        startsAt,
        0,
        params.lane,
      ),
    );
  const build = () => d.contract.tap(a.publicKey, m, params, d.now, sign(a, m));
  d.now = startsAt + 30;
  assert.throws(
    () => d.er(d.contract.tap(b.publicKey, m, params, d.now, sign(b, m)), 'wrong-key'),
    rejects('TapSignature'),
  );
  assert.throws(() =>
    d.er(d.contract.tap(a.publicKey, m, params, d.now, sign(a, n)), 'wrong-record'),
  );
  const changed = build();
  changed[1].data[changed[1].data.length - 1] = (params.lane + 1) % 4;
  assert.throws(() => d.er(changed, 'changed'), rejects('TapSignature'));
  const noSignature = build().slice(1);
  assert.throws(() => d.er(noSignature, 'unsigned'), rejects('TapSignature'));
  const broken = build();
  broken[0].data[57] ^= 1;
  assert.throws(() => d.er(broken, 'bad-signature'));
  assert.equal(d.record(m).run.attempted, 0);
  d.er(build(), 'first');
  assert.throws(() => d.er(build(), 'replay'), rejects('Attempt'));
  d.strike(a, m, r, 1, (r.lanes[1] + 2) % 4);
  assert.throws(() => d.strike(a, m, r, 1), rejects('Attempt'));
  d.strike(a, m, r, 2, r.lanes[2], -90);
  d.strike(a, m, r, 3, r.lanes[3], 91);
  d.strike(a, m, r, 4, r.lanes[4], 180);
  d.strike(a, m, r, 5, r.lanes[5], 181);
  const result = d.record(m);
  assert.equal(result.run.points, 6);
  assert.deepEqual(review(result.run.notes), { perfect: 2, good: 2, missed: 28, best: 3, points: 6 });
  assert.equal(result.run.attempted, 0b111111);
});

test('a rejected base withdrawal can be reconciled, then a valid deposit restores the balance', () => {
  const d = sandbox(),
    a = d.join();
  const bank = (dir, units, nonce) =>
    d.base(d.contract.bank(a.publicKey, dir, units, nonce), 'bank', a);
  d.save('market', null, true);
  assert.throws(() => bank(true, 38401, 0), rejects('Balance'));
  d.base(d.contract.audit(), 'audit market');
  assert.equal(d.runtime.get(d.contract.market, BASE).owner, DELEGATION_PROGRAM_ID.toString());
  assert.equal(d.book().audits, 1);
  d.save('market', null, true);
  bank(true, 15000, 0);
  assert.equal(d.runtime.get(a.publicKey, BASE).lamports, 1_500_000);
  assert.equal(d.member(a).balance, 23400);
  checkBacking(d);
  d.save('market', null, true);
  assert.throws(() => bank(false, 15000, 0), rejects('Replay'));
  bank(false, 15000, 1);
  assert.equal(d.member(a).balance, 38400);
  assert.equal(d.runtime.get(a.publicKey, BASE)?.lamports || 0, 0);
  checkBacking(d);
  d.join();
});

test('one SPL unit survives custody exit, transfer outside the game and deposit by a second owner', () => {
  const d = sandbox(),
    a = d.join(),
    b = d.join(),
    mint = d.press(),
    address = edition(mint).address;
  const move = (pair, withdraw, revision) =>
    d.base(d.contract.moveToken(pair.publicKey, mint, withdraw, revision), 'move', pair);
  const supply = d.mintData(mint);
  assert.equal(supply.supply, 1n);
  assert.equal(supply.decimals, 0);
  assert.equal(supply.mintAuthorityOption, 0);
  assert.equal(supply.freezeAuthorityOption, 0);
  d.play(a, mint, 'buy', { revision: 1, played: false, expected: 12800 });
  assert.equal(d.token(mint, address).amount, 1n);
  d.save('record', mint, true);
  assert.throws(() => move(b, true, 2), rejects('Owner'));
  d.base(d.contract.audit(mint), 'audit record');
  assert.equal(d.record(mint).audits, 1);
  d.save('record', mint, true);
  move(a, true, 2);
  assert.equal(d.record(mint, BASE).external, true);
  assert.throws(
    () => d.play(a, mint, 'list', { revision: 3, ask: 11100, minimum: 6400 }),
    rejects('Unavailable'),
  );
  assert.equal(d.token(mint, address).amount, 0n);
  assert.equal(d.token(mint, a).amount, 1n);
  d.base(d.contract.sendToken(a.publicKey, mint, b.publicKey), 'send', a);
  assert.equal(d.token(mint, b).amount, 1n);
  assert.equal(d.token(mint, a).amount, 0n);
  d.save('record', mint, true);
  assert.throws(() => move(a, false, 3), rejects('Custody'));
  move(b, false, 3);
  assert.equal(d.record(mint).owner, str(b));
  assert.equal(d.record(mint).external, false);
  assert.equal(d.token(mint, b).amount, 0n);
  assert.equal(d.token(mint, address).amount, 1n);
  d.play(b, mint, 'list', { revision: 4, ask: 10400, minimum: 5200 });
  assert.equal(d.record(mint).ask, 10400);
  checkBacking(d);
});

test('archives are pinned, numbered, single use, and cannot be overwritten with altered prices', () => {
  const d = sandbox(),
    a = d.join(),
    mint = d.prepare(),
    args = { index: 0, asset: 2, artwork: 1, title: 'Tidal Memory', mix: 2, ask: 0, minimum: 0 };
  const [press] = d.contract.play(a.publicKey, mint, 'press_archive', args, d.now);
  press.data[press.data.length - 2] ^= 1;
  assert.throws(() => d.er([press], 'bad-archive', a), rejects('Archive'));
  d.press(0, args, a, mint);
  const r = d.record(mint);
  assert.equal(r.artist, str(a));
  assert.equal(r.owner, str(a));
  assert.equal(r.title, args.title);
  assert.equal(r.source, 1);
  assert.deepEqual(r.prices, ARCHIVES[0].prices);
  assert.throws(() => d.press(0), rejects('DuplicatePress'));
  assert.throws(() => d.press(3, { title: 'Better?' }, a, mint), rejects('Pressed'));
  assert.equal(d.book().used[3], false);
  const take = d.perform(a, mint, 22);
  d.play(a, mint, 'finish', { revision: take.revision, mode: 2 });
  assert.equal(d.record(mint).lead.points, 22);
  assert.equal(d.member(a).balance, 38400);
});

test('a perfect performance reaches the exact minimum even with an assist, while a smaller pass cannot replace it', () => {
  const d = sandbox(),
    a = d.join(),
    b = d.join(),
    m = d.press();
  const first = d.perform(a, m, 20);
  d.play(a, m, 'finish', { revision: first.revision, mode: 1 });
  const other = d.perform(b, m, 10);
  assert.throws(
    () => d.play(b, m, 'finish', { revision: other.revision, mode: 1 }),
    rejects('NoImprovement'),
  );
  d.play(b, m, 'finish', { revision: other.revision, mode: 0 });
  const r = d.perform(b, m, 64);
  assert.equal(r.run.attempted, 0xffffffff);
  assert.equal(r.run.points, 64);
  d.play(b, m, 'buy', { revision: r.revision, expected: 6400, played: true });
  assert.equal(d.member(a).royalties, 0);
  assert.equal(d.record(m).sale.price, 6400);
  assert.equal(d.member(d.runtime.operator).balance, 10_000_000 - 2 * 38_400 + 6_400);
  checkBacking(d);
});

test('program consumes validated feed bytes and refuses stale, mismatched or incomplete price frames', () => {
  const d = sandbox(),
    a = d.join(),
    m = d.prepare();
  const values = [];
  const mirror = (stamp, spoof = false, missing = false) => {
    FEEDS.forEach((address, i) => {
      const data = Buffer.alloc(144);
      data[40] = 1;
      (spoof && i === 0 ? FEEDS[2] : address).toBuffer().copy(data, 41);
      data.writeBigInt64LE(BigInt(5_810_000_000 + i * 1e9 + (stamp % 1e4)), 73);
      data.writeBigInt64LE(BigInt(Math.floor(stamp / 1000)), 93);
      data.writeBigUInt64LE(BigInt(stamp + (missing && i === 1 ? 50 : 0)), 133);
      d.runtime.restore({ key: address, owner: ORACLE, data, lamports: d.runtime.rent(144) });
    });
    d.er(d.contract.sample(), 'frame');
  };
  const params = { asset: 2, artwork: 1, mix: 1, title: 'Sunrise', ask: 9000, minimum: 4000 };
  assert.throws(() => d.play(a, m, 'press', params), rejects('Warming'));
  assert.throws(() => mirror(d.now, true), rejects('Oracle'));
  assert.throws(() => mirror(d.now, false, true), rejects('Stale'));
  assert.throws(() => mirror(d.now - 5000), rejects('Stale'));
  mirror(d.now);
  assert.throws(() => mirror(d.now), rejects('Stale'));
  d.now += 4000;
  for (let i = 0; i < 35; i++) {
    d.now += 500;
    mirror(d.now);
    values.push(7_810_000_000 + (d.now % 1e4));
  }
  d.play(a, m, 'press', params);
  const r = d.record(m);
  assert.equal(r.source, 2);
  assert.deepEqual(r.prices, values.slice(-32));
  assert.deepEqual(r.lanes, chart(r.prices));
  assert.deepEqual(
    r.intervals,
    Array.from({ length: 32 }, (_, i) => 500 * i),
  );
  const n = d.prepare();
  assert.throws(() => d.play(a, n, 'press', params), rejects('DuplicatePress'));
  d.now += 500;
  mirror(d.now);
  d.play(a, n, 'press', params);
  assert.equal(d.record(n).serial, 2);
  d.now += 5000;
  assert.throws(() => d.play(a, d.prepare(), 'press', params), rejects('Stale'));
});
