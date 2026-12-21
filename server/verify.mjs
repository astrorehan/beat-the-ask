// Run the submitted guest, tap and sale instructions from a signed receipt in a
// fresh VM. The signed pre-state is supplied by the store. Its authenticity is
// distinct from independently checking execution from that pre-state.
import { MagicSVM } from '@magicblock-labs/magicsvm';
import { readFileSync } from 'node:fs';
import { Transaction, PublicKey, SystemProgram } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, MintLayout, AccountLayout } from '@solana/spl-token';
import bs58 from 'bs58';
import { BASE, ER, BINARY, BINARY_HASH, DEVNET_BINARY } from './runtime.mjs';
import { key, hash, discriminator, decodeMarket, decodeRecord } from './codec.mjs';
import { samples } from '../shared/samples.js';
import { PROGRAM, Contract, edition } from './instructions.mjs';
import { unseal } from './storage.mjs';
import { review, price, chart, LAMPORTS_PER_UNIT } from '../shared/rules.js';
import { checkMemo } from '../shared/consent.js';
import { checkSettlement } from './rpc/settlement.mjs';

function expect(ok, reason) {
  if (!ok) throw Error('Receipt check failed. ' + reason);
}
const pub = (address) => key(address).toBase58();
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const addresses = (ix) => ix.keys.map((m) => pub(m.pubkey));
const PROGRAM_ID = pub(PROGRAM),
  TOKEN = pub(TOKEN_PROGRAM_ID),
  SYSTEM = pub(SystemProgram.programId);
const play = ['buy', 'finish', 'gift', 'list', 'press', 'press_archive'];
const bank = ['withdraw', 'deposit'],
  token = ['withdrawToken', 'depositToken', 'sendToken'];
const PLAIN_TX_LIMIT = 1232;
function unpack(b64, max = 10_240) {
  expect(typeof b64 === 'string' && b64.length <= Math.ceil(max / 3) * 4, 'Invalid encoded length.');
  const bytes = Buffer.from(b64, 'base64');
  expect(
    bytes.toString('base64') === b64 && bytes.length <= max,
    'Malformed base64 or oversized data.',
  );
  return bytes;
}
function exact(actual, expected) {
  expect(
    actual.length === expected.length &&
      actual.every(
        (ix, i) =>
          ix.programId.equals(expected[i].programId) &&
          ix.data.equals(expected[i].data) &&
          equal(addresses(ix), addresses(expected[i])),
      ),
    'Instruction set has been altered.',
  );
}
function checkMarket(data, p) {
  const book = decodeMarket(data);
  expect(book.authority === p.operator && book.members[0].key === p.operator, 'Unexpected operator.');
  expect(new Set(book.members.map((m) => m.key)).size === book.members.length, 'Duplicate guest.');
  expect(
    book.members.reduce((sum, m) => sum + m.balance, 0) === book.deposits,
    'Credits do not balance.',
  );
  return book;
}
function checkRecord(data, p) {
  const r = decodeRecord(data);
  expect(
    r.authority === p.operator &&
      r.mint === p.mint &&
      r.serial === p.serial &&
      r.custody === pub(edition(r.mint).custody),
    'Wrong edition.',
  );
  expect(equal(r.lanes, chart(r.prices)), 'The notes differ from the market data.');
  for (const take of [r.assist, r.run, r.lead, r.backing])
    expect(
      take.notes.every((n) => n <= 181) && review(take.notes).points === take.points,
      'Invalid take.',
    );
  return r;
}

// All archived transactions are verified with their original signatures.
// Only recent-blockhash liveness is skipped so an old receipt can be replayed.
class Replay {
  constructor(payload) {
    this.p = payload;
    this.contract = new Contract(payload.operator);
    this.vm = new MagicSVM().withSigverify(true).withBlockhashCheck(false);
    // Use the rent schedule observed for each recorded deployment. Never
    // take the schedule or executable path from an imported receipt.
    const devnet = payload.cluster === 'devnet';
    if (payload.cluster === 'local-rpc' || devnet) {
      const rent = this.vm.getRent();
      rent.lamportsPerByteYear = devnet ? 2575n : 5080n;
      this.vm.setRent(rent);
    }
    this.vm.addProgramFromFile(PROGRAM, devnet ? DEVNET_BINARY : BINARY);
    this.vm.airdrop(key(payload.operator), 20_000_000_000n);
    this.signed = 0;
    this.executed = 0;
    this.cu = 0;
    this.clockCorrections = 0;
    this.seen = new Set();
  }
  decode(row, label, target) {
    expect(
      row?.label === label && row.target === target && row.cluster === this.p.cluster,
      'Unexpected signature context for ' + label + '.',
    );
    const bytes = unpack(row.bytes, PLAIN_TX_LIMIT);
    const tx = Transaction.from(bytes);
    expect(
      tx.feePayer?.toBase58() === this.p.operator &&
        tx.verifySignatures() &&
        bs58.encode(tx.signature) === row.signature &&
        !this.seen.has(row.signature),
      'Invalid or reused ' + label + ' signature.',
    );
    this.seen.add(row.signature);
    this.signed++;
    const ixs = tx.instructions.slice(0, -1);
    const memo = tx.instructions.at(-1);
    checkMemo({ program: pub(memo.programId), accounts: addresses(memo), data: memo.data }, label);
    expect(
      Number.isSafeInteger(row.blockTime) &&
        row.blockTime > 0 &&
        Number.isSafeInteger(row.ts) &&
        Math.abs(row.ts / 1000 - row.blockTime) < 5,
      'Bad transaction clock.',
    );
    return { row, tx, ixs };
  }
  load(address, raw, owner = PROGRAM, lamports) {
    const data = unpack(raw);
    this.vm.setAccount({
      address: key(address),
      programAddress: key(owner),
      data,
      executable: false,
      lamports:
        lamports === undefined
          ? this.vm.minimumBalanceForRentExemption(BigInt(data.length))
          : BigInt(lamports),
    });
  }
  account(address) {
    return this.vm.getAccountFor(key(address), { target: BASE });
  }
  match(address, raw) {
    const account = this.account(address);
    expect(
      account.exists && Buffer.from(account.data).equals(unpack(raw)),
      'Replay produced different account data.',
    );
  }
  run({ row, tx }) {
    const time = this.vm.getClock();
    time.unixTimestamp = BigInt(row.blockTime);
    this.vm.setClock(time);
    // The local ER can seal a block just as the second changes. Its slot
    // timestamp (or our fallback for a missing one) may be one second ahead
    // of the Clock sysvar read during execution. The compiled validate_time
    // branch then consumes exactly one fewer unit. Only use that path if
    // the original instruction succeeds at both times with identical writes.
    let expectedWrites;
    if (
      row.cluster === 'local-rpc' &&
      row.target === ER &&
      ['list', 'gift', 'start', 'tap', 'finish', 'buy'].includes(row.label)
    ) {
      if (row.estimatedClock)
        expect(row.blockTime === Math.floor(row.ts / 1000), 'Invalid estimated block time.');
      const stamp = tx.instructions.at(-2).data.readBigUInt64LE(12);
      if (stamp / 1000n === time.unixTimestamp) {
        const normal = this.vm.simulateTransaction(tx, { target: BASE });
        if (!normal.err && Number(normal.meta().computeUnitsConsumed()) === row.units + 1) {
          expectedWrites = normal.postAccounts();
          time.unixTimestamp -= 1n;
          this.vm.setClock(time);
        }
      }
    }
    const result = this.vm.sendTransaction(tx, { target: BASE });
    expect(!result.err, 'Program rejected ' + row.label + ' during replay.');
    const units = Number(result.computeUnitsConsumed());
    // The public validators meter differently from MagicSVM 0.3.1. For
    // the pinned devnet receipts compare the resulting bytes and report
    // local CU separately. The local recordings also require CU equality.
    if (this.p.cluster !== 'devnet')
      expect(
        units === row.units,
        'Reported compute usage differs from replay for ' + row.label + '.',
      );
    if (expectedWrites) {
      expect(expectedWrites.length > 0, 'Missing clock-boundary comparison.');
      for (const expected of expectedWrites) {
        const actual = this.account(expected.address.toBase58());
        expect(
          actual.exists &&
            actual.lamports === expected.lamports &&
            actual.executable === expected.executable &&
            actual.programAddress.equals(expected.programAddress) &&
            Buffer.from(actual.data).equals(expected.data),
          'Clock choice changed account state.',
        );
      }
      this.clockCorrections++;
    }
    this.cu += units;
    this.executed++;
  }
  bindEdition() {
    const p = this.p,
      c = this.contract;
    expect(p.market === pub(c.market) && p.vault === pub(c.vault), 'Wrong market or vault PDA.');
    const market = this.decode(p.marketDelegation, 'delegate-market', BASE);
    const validator = market.ixs[0].keys.at(-1).pubkey;
    this.validator = validator.toBase58();
    if (p.cluster === 'devnet')
      expect(this.validator === samples.devnet.validator, 'Wrong devnet validator.');
    exact(market.ixs, c.delegate(validator));
    if (!p.mint) return;
    const { mint, address, custody } = edition(p.mint);
    expect(pub(address) === p.record, 'Wrong record PDA.');
    const minting = this.decode(p.preparation, 'prepare', BASE);
    exact(minting.ixs, c.prepare(mint, Number(this.vm.minimumBalanceForRentExemption(82n))));
    this.run(minting);
    const unit = MintLayout.decode(Buffer.from(this.account(mint).data));
    const held = AccountLayout.decode(Buffer.from(this.account(custody).data));
    expect(
      unit.supply === 1n &&
        !unit.decimals &&
        !unit.mintAuthorityOption &&
        !unit.freezeAuthorityOption &&
        held.mint.equals(mint) &&
        held.amount === 1n &&
        held.owner.equals(address),
      'Invalid token or escrow.',
    );
    exact(this.decode(p.recordDelegation, 'delegate-record', BASE).ixs, c.delegate(validator, mint));
    if (p.action.startsWith('press')) this.match(address, p.snapshot.recordBefore);
  }
  checkCommit() {
    const { action, settlement, release, mint, snapshot } = this.p;
    const verifyBase = (receipt, kind) => {
      if (!['local-rpc', 'devnet'].includes(this.p.cluster)) return;
      const addresses = [
        ...(kind === 'record' ? [] : [this.p.market]),
        ...(kind === 'market' ? [] : [this.p.record]),
      ];
      checkSettlement(receipt.observedBase, addresses, this.validator, receipt === release);
    };
    if (play.includes(action) || action === 'join') {
      const kind =
        action === 'join' ? 'market' : ['list', 'gift'].includes(action) ? 'record' : 'both';
      const { ixs } = this.decode(settlement, 'save-' + kind, ER);
      exact(ixs, this.contract.save(kind, false, mint));
      verifyBase(settlement, kind);
      expect(
        (kind === 'record' || snapshot.marketSynced) && (kind === 'market' || snapshot.recordSynced),
        'Uncommitted result.',
      );
    } else {
      if (action === 'sendToken' || (action === 'depositToken' && !release)) return;
      const kind = bank.includes(action) ? 'market' : 'record';
      const { ixs } = this.decode(release, 'release-' + kind, ER);
      exact(ixs, this.contract.save(kind, true, mint));
      verifyBase(release, kind);
    }
  }
  playInstruction(decoded, name) {
    const { operator, actor, market, record } = this.p;
    const tap = name === 'tap';
    const ixs = decoded.ixs,
      ix = ixs.at(-1);
    const expected = tap
      ? [operator, market, record, 'Sysvar1nstructions1111111111111111111111111']
      : [operator, actor, market, record];
    expect(
      ixs.length === (tap ? 2 : 1) &&
        ix.programId.equals(PROGRAM) &&
        ix.data.subarray(0, 8).equals(discriminator('global:' + name)) &&
        equal(addresses(ix), expected),
      'Mismatched ' + name + ' instruction.',
    );
  }
  performance() {
    const { start, taps, playbackSeed, market, record, actor, snapshot } = this.p;
    const before = decodeRecord(unpack(snapshot.recordBefore));
    expect(
      before.run.player === actor && Array.isArray(taps) && taps.length <= 32,
      'Invalid performance.',
    );
    this.load(market, playbackSeed.market);
    this.load(record, playbackSeed.record);
    const first = this.decode(start, 'start', ER);
    this.playInstruction(first, 'start');
    this.run(first);
    const changes = playbackSeed.roster ?? [];
    expect(Array.isArray(changes) && changes.length <= taps.length + 1, 'Invalid roster history.');
    let pointer = 0;
    for (let i = 0; i <= taps.length; i++) {
      if (changes[pointer]?.pos === i) {
        // Accounts can gain guests during a take. Only the store-signed
        // ledger can advance, never the record or this player's reservation.
        const previous = checkMarket(Buffer.from(this.account(market).data), this.p);
        const update = changes[pointer++].market;
        const next = checkMarket(unpack(update), this.p);
        const seat = previous.members.findIndex((m) => m.key === actor);
        expect(
          next.members.length > previous.members.length &&
            seat >= 0 &&
            previous.members.every((m, j) => next.members[j].key === m.key) &&
            next.members[seat].active === previous.members[seat].active &&
            next.members[seat].until === previous.members[seat].until,
          'Invalid change to the roster.',
        );
        this.load(market, update);
      }
      if (i === taps.length) break;
      const row = taps[i];
      const tap = this.decode(row, 'tap', ER);
      this.playInstruction(tap, 'tap');
      this.run(tap);
    }
    expect(pointer === changes.length, 'Unused or unordered roster entry.');
    // While a song plays, unrelated sales and ticks can change the rest of
    // the ledger. This record and the player's reservation must still match.
    this.match(record, snapshot.recordBefore);
    const player = (data) => decodeMarket(data).members.find((v) => v.key === actor);
    const replayed = player(Buffer.from(this.account(market).data));
    const saved = player(unpack(snapshot.marketBefore));
    expect(
      replayed.active === saved.active && replayed.until === saved.until,
      'Different reservation.',
    );
  }
  auxiliaries(main, rec) {
    const { snapshot: s, actor, action, mint } = this.p;
    const player = key(actor),
      c = this.contract;
    const ix = main.ixs.at(-1);
    let expected;
    if (bank.includes(action)) {
      exact(
        main.ixs,
        c.bank(player, action === 'withdraw', ix.data.readUInt32LE(9), ix.data.readUInt32LE(13)),
      );
      expected = [
        [this.p.vault, PROGRAM_ID],
        [actor, SYSTEM],
      ];
    } else if (token.includes(action)) {
      const moving = action === 'sendToken';
      if (moving) {
        const recipient = main.ixs[0].keys[2].pubkey;
        exact(main.ixs, c.sendToken(player, mint, recipient));
      } else exact(main.ixs, c.moveToken(player, mint, action === 'withdrawToken', rec.revision));
      const src = pub(ix.keys[moving ? 0 : 4].pubkey);
      expected = [
        [mint, TOKEN],
        [rec.custody, TOKEN],
        [src, TOKEN],
      ];
      if (moving) expected.push([pub(ix.keys[2].pubkey), TOKEN]);
    } else {
      expect(!s.auxBefore && !s.auxAfter, 'Unexpected extra accounts.');
      return;
    }
    expect(
      s.auxBefore?.length === expected.length && s.auxAfter?.length === expected.length,
      'Missing balances.',
    );
    for (const [i, [address, owner]] of expected.entries()) {
      const older = s.auxBefore[i],
        newer = s.auxAfter[i];
      expect(
        address === older.key &&
          address === newer.key &&
          !older.executable &&
          !newer.executable &&
          (older.absent || owner === older.owner) &&
          (newer.absent || owner === newer.owner),
        'Invalid wallet or treasury.',
      );
      if (!older.absent) this.load(address, older.data, owner, older.lamports);
    }
  }
  matchAuxiliary() {
    for (const row of this.p.snapshot.auxAfter ?? []) {
      const acc = this.account(row.key);
      if (row.absent) {
        expect(!acc.exists, 'Unexpected wallet.');
        continue;
      }
      this.match(row.key, row.data);
      expect(
        Number(acc.lamports) === row.lamports &&
          new PublicKey(acc.programAddress.toBytes()).toBase58() === row.owner,
        'Wallet or vault does not match replay.',
      );
    }
  }
  check() {
    const p = this.p,
      s = p.snapshot;
    this.bindEdition();
    this.checkCommit();
    const hasRecord = play.includes(p.action) || token.includes(p.action);
    const base = bank.includes(p.action) || token.includes(p.action);
    expect(hasRecord === !!p.record && hasRecord === !!p.mint, 'Inconsistent asset reference.');
    const main = this.decode(p.transaction, p.action, base ? BASE : ER);
    expect(main.row.ts === p.time, 'Receipt transaction time differs.');
    const before = hasRecord ? decodeRecord(unpack(s.recordBefore)) : null;
    const after = hasRecord ? checkRecord(unpack(s.recordAfter), p) : null;
    const shouldReplay =
      p.action === 'finish' || (p.action === 'buy' && main.ixs.at(-1).data[20] === 1);
    if (shouldReplay) this.performance();
    else expect(!p.start && !p.taps && !p.playbackSeed, 'Additional performance on direct sale.');
    if (play.includes(p.action)) this.playInstruction(main, p.action);
    else if (p.action === 'join') exact(main.ixs, this.contract.join(key(p.actor)));
    this.auxiliaries(main, before);
    const opening = checkMarket(unpack(s.marketBefore), p);
    const closing = checkMarket(unpack(s.marketAfter), p);
    expect(
      s.vaultRent === Number(this.vm.minimumBalanceForRentExemption(40n)) &&
        s.vaultLamports - s.vaultRent === closing.deposits * LAMPORTS_PER_UNIT,
      'Invalid reserve level.',
    );
    this.load(p.market, s.marketBefore);
    if (hasRecord) this.load(p.record, s.recordBefore);
    this.run(main);
    this.match(p.market, s.marketAfter);
    if (hasRecord) this.match(p.record, s.recordAfter);
    this.matchAuxiliary();
    if (p.action === 'buy') this.checkSale(after, opening, closing);
    return {
      operator: p.operator,
      cluster: p.cluster,
      program: PROGRAM_ID,
      action: p.action,
      actor: p.actor,
      record: after?.title,
      edition: p.serial,
      signature: p.transaction.signature,
      signaturesChecked: this.signed,
      transactionsReplayed: this.executed,
      computeUnits: this.cu,
      clockCorrections: this.clockCorrections,
      strikes: p.taps?.length,
      points: shouldReplay ? before.run.points : undefined,
      payment: p.action === 'buy' ? after.sale.price : undefined,
      assistance: p.action === 'buy' ? after.sale.reward : undefined,
      outcome:
        p.cluster === 'devnet'
          ? 'Signatures and replay match the recorded devnet accounts. Compute units are local.'
          : 'Signatures and replay match the signed local snapshot.',
    };
  }
  checkSale(after, opening, closing) {
    const sale = after.sale;
    const eligible = sale.helper && sale.helper !== sale.buyer && sale.helper !== sale.seller;
    const quote = price(sale.original, sale.minimum, sale.assistance, sale.score, eligible);
    const balance = (book, k) => book.members.find((m) => m.key === k)?.balance;
    const diff = (k) => balance(closing, k) - balance(opening, k);
    expect(
      quote.total === sale.price &&
        quote.helper === sale.reward &&
        sale.buyer === this.p.actor &&
        after.owner === sale.buyer &&
        diff(sale.buyer) === -quote.total &&
        diff(sale.seller) === quote.seller &&
        (!eligible || diff(sale.helper) === quote.helper) &&
        quote.seller >= sale.minimum,
      'Sale split mismatch.',
    );
  }
}

export function verifyReceipt(envelope, expectedOperator = null) {
  const p = unseal(envelope, 'bta.receipt.v1', expectedOperator);
  const pin = samples.devnet;
  const devnet =
    p.cluster === 'devnet' &&
    p.engine === 'Solana devnet + MagicBlock Asia' &&
    envelope.issuer === pin.operator &&
    [pin.press, pin.pass, pin.sale, ...pin.custody].includes(envelope.signature);
  expect(
    ((p.cluster === 'local' && p.engine === 'MagicSVM') ||
      (p.cluster === 'local-rpc' && p.engine === 'Surfpool + MagicBlock') ||
      devnet) &&
      p.operator === envelope.issuer,
    'Unknown issuer or chain.',
  );
  const binary = devnet ? hash(readFileSync(DEVNET_BINARY)).toString('hex') : BINARY_HASH;
  expect(p.binarySha256 === binary, 'The local program binary does not match this receipt.');
  expect(['join', ...play, ...bank, ...token].includes(p.action), 'Unknown action.');
  return new Replay(p).check();
}
