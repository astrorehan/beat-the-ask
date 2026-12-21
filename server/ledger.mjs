import { rankSession } from './session.mjs';
import { Keypair } from '@solana/web3.js';
import {
  AccountLayout,
  MintLayout,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { DELEGATION_PROGRAM_ID } from '@magicblock-labs/ephemeral-rollups-sdk';
import { BASE, ER, LocalRuntime, BINARY_HASH } from './runtime.mjs';
import { Contract, PROGRAM, ARCHIVES, edition } from './instructions.mjs';
import { decodeMarket, decodeRecord, RuleError, key } from './codec.mjs';
import { ingestLocal } from './feeds.mjs';
import { milestone } from './lineage.mjs';
import { Storage } from './storage.mjs';
import { LAMPORTS_PER_UNIT, FEED_FRESH_MS, chart } from '../shared/rules.js';

import { STOCK } from '../shared/stock.js';
export { STOCK };

const publicKey = (k) => key(k).toBase58();
const walletAddress = (player, mint) => getAssociatedTokenAddressSync(key(mint), key(player));
const MAX_EVENTS = 64;
const toStored = ({ data, ...attrs }) => ({ ...attrs, data: data.toString('base64') });
const fromStored = ({ data, ...attrs }) => ({ ...attrs, data: Buffer.from(data, 'base64') });

export function summary({ bytes, ...tx }) {
  return tx;
}

export class Ledger {
  constructor({
    storage = new Storage(),
    now = Date.now,
    stock = STOCK,
    runtime = null,
    defer = false,
  } = {}) {
    this.now = now;
    this.storage = storage;
    this.rt = runtime ?? new LocalRuntime({ operator: storage.operator, now });
    this.binary = this.rt.binary ?? BINARY_HASH;
    this.contract = new Contract(this.rt.authority);
    this.records = new Map();
    this.tokenAccounts = new Set();
    this.history = [];
    this.funding = 10_000_000;
    this.blank = [];
    this.latest = null;
    this.frames = 0;
    this.feedState = 'offline';
    this.eventId = 0;
    this.saved = null;
    this.lastPulse = null;
    this.marketDelegation = null;
    if (defer) return;
    const saved = storage.load();
    if (saved) this.restore(saved);
    else {
      this.rt.send(BASE, this.contract.initialize(this.funding), 'initialize');
      this.marketDelegation = this.delegate();
      for (const [title, artwork, mix, ask, minimum, index] of stock) {
        this.housePress({
          title,
          artwork,
          mix,
          ask: ask * 100,
          minimum: minimum * 100,
          index,
          asset: ARCHIVES[index].asset,
        });
      }
    }
    this.audit();
    this.persist();
  }
  get authority() {
    return this.rt.authority.toBase58();
  }
  market(layer = ER) {
    return decodeMarket(this.rt.get(this.contract.market, layer).data);
  }
  entry(serial) {
    const item = this.records.get(serial);
    if (!item) throw new RuleError('No record has that number.', 'UnknownRecord', 404);
    return item;
  }
  read(item, layer = item.baseOnly ? BASE : ER) {
    const rec = decodeRecord(this.rt.get(item.address, layer).data);
    return { ...rec, address: item.address };
  }
  wallet(player) {
    return this.rt.get(key(player), BASE)?.lamports ?? 0;
  }
  cashMinimum() {
    return this.rt.rent(0);
  }
  delegate(mint = null) {
    const ixs = this.contract.delegate(this.rt.validator, mint);
    return this.rt.send(BASE, ixs, mint ? 'delegate-record' : 'delegate-market');
  }
  checkpoint(kind, item = null, release = false) {
    const target = item?.mint;
    const receipt = this.rt.send(
      ER,
      this.contract.save(kind, release, target),
      release ? 'release-' + kind : 'save-' + kind,
    );
    const addresses = [
      ...(kind === 'record' ? [] : [this.contract.market]),
      ...(kind === 'market' ? [] : [item.address]),
    ];
    for (const address of addresses) {
      const a = this.rt.get(address, BASE),
        b = this.rt.get(address, ER);
      if (!a || !b || !a.data.equals(b.data))
        throw Error('Committed account does not match its ER state.');
      const expected = release ? PROGRAM.toBase58() : DELEGATION_PROGRAM_ID.toString();
      if (a.owner !== expected) throw Error('Unexpected owner after settlement.');
    }
    this.saved = summary(receipt);
    return receipt;
  }
  // MagicSVM mirrors the first successful base write back into its ER.
  // Even a rejected action must leave the market writable for other users.
  withBase(kind, item, submit) {
    const address = kind === 'record' ? item.address : this.contract.market;
    // External records restored from disk are already on the base layer.
    // Only a successful return of the SPL unit permits delegation.
    if (kind === 'record' && item.baseOnly) {
      const tx = submit();
      item.delegation = this.delegate(item.mint);
      delete item.baseOnly;
      return { tx };
    }
    const release = this.checkpoint(kind, item, true);
    let tx, failed;
    try {
      tx = submit();
    } catch (error) {
      failed = error;
    }
    try {
      if (this.rt.get(address, BASE).owner === PROGRAM.toBase58()) {
        this.rt.send(BASE, this.contract.audit(item?.mint ?? null), 'audit-' + kind);
      }
      const base = this.rt.get(address, BASE),
        er = this.rt.get(address, ER);
      if (base.owner !== DELEGATION_PROGRAM_ID.toString() || !er?.data.equals(base.data))
        throw Error('Failed to restore the delegated account after the base operation.');
    } catch (recovery) {
      if (failed)
        throw new AggregateError(
          [failed, recovery],
          'Base operation failed and the account could not be restored.',
        );
      throw recovery;
    }
    if (failed) throw failed;
    return { tx, release };
  }
  observe(frame) {
    const receipt = ingestLocal(this.rt, this.contract, frame);
    this.frames++;
    this.lastPulse = summary(receipt);
    this.feedState = 'live';
    return this.feed();
  }
  feed(book = this.market()) {
    const last = book.tape.at(-1);
    const fresh =
      last && Math.abs(this.now() - last.ms) <= FEED_FRESH_MS && this.feedState === 'live';
    return {
      status: fresh ? 'live' : this.feedState === 'live' ? 'stale' : this.feedState,
      ready: !!fresh && book.tape.length === 32,
      count: fresh ? book.tape.length : 0,
      stamps: fresh ? book.tape : [],
      lastFrame: this.lastPulse,
      frames: this.frames,
    };
  }
  blankRecord() {
    if (this.blank.length) return this.blank.pop();
    const mint = Keypair.generate();
    const { address, custody } = edition(mint.publicKey);
    return {
      keypair: mint,
      item: {
        mint: mint.publicKey.toBase58(),
        address: address.toBase58(),
        custody: custody.toBase58(),
        evidence: {},
        taps: [],
        externalOwner: null,
      },
    };
  }
  mintBlank(slot) {
    if (slot.item.preparation) return;
    const { keypair, item } = slot;
    const tx = this.rt.send(
      BASE,
      this.contract.prepare(keypair.publicKey, this.rt.rent(82)),
      'prepare',
      [keypair],
    );
    item.preparation = tx;
    item.delegation = this.delegate(item.mint);
    delete slot.keypair;
  }
  housePress(fields, action = 'press_archive') {
    const slot = this.blankRecord();
    this.mintBlank(slot);
    const item = slot.item;
    const ixs = this.contract.play(this.rt.authority, item.mint, action, fields, this.now());
    const before = this.before(item, action, this.authority);
    const tx = this.rt.send(ER, ixs, action);
    const save = this.checkpoint('both', item);
    this.recordEvent({ action, item, tx, save, before, actor: this.authority, boot: true });
    return item;
  }
  track(action, item, actor, tx, id, change) {
    const rec = item ? this.read(item) : null;
    const event = {
      id,
      action,
      actor,
      serial: rec?.serial ?? null,
      title: rec?.title ?? null,
      ts: tx.ts,
      signature: tx.signature,
      seq: tx.sequence,
      ...change,
      // Freeze public receipt references when the record changes hands.
      // A later owner may overwrite Side B or sell the token on.
      ...(action === 'buy' ? { sale: rec.sale, recording: { ...item.evidence } } : {}),
    };
    this.history.unshift(event);
    this.history.length = Math.min(this.history.length, MAX_EVENTS);
  }
  recordEvent({ action, item, actor, tx, save, release, before = null, boot = false, mode }) {
    const rec = item ? this.read(item) : null;
    const minting = action === 'press' || action === 'press_archive';
    if (minting) this.records.set(rec.serial, item);
    this.latest = summary(tx);
    this.eventId++;
    if (action === 'start') {
      item.taps = [];
      item.start = tx;
      item.playbackSeed = { market: before.market, record: before.bytes };
      return { serial: rec.serial, tx: this.latest };
    }
    if (action === 'tap') {
      item.taps.push(tx);
      return { serial: rec.serial, tx: this.latest };
    }
    const performed =
      item &&
      ['buy', 'finish'].includes(action) &&
      before?.rec?.run.player === actor &&
      (action !== 'buy' || before.rec.run.until > rec.sale.when);
    const stored = (address, layer) => this.rt.get(address, layer).data.toString('base64');
    if (action === 'join') {
      // The market contains a variable-length Anchor vector. Its length
      // affects metered deserialization even for a tap by an earlier
      // guest. Record intervening growth at the next input boundary.
      const market = stored(this.contract.market, ER);
      for (const active of this.records.values()) {
        if (!active.start || !active.playbackSeed) continue;
        const pos = active.taps.length;
        const changes = (active.playbackSeed.roster ??= []);
        if (changes.at(-1)?.pos === pos) changes.pop();
        changes.push({ pos, market });
      }
    }
    const change = milestone(item, action, before?.rec, rec, mode);
    const details = {
      lineage: change?.signed,
      cluster: this.rt.cluster,
      engine: this.rt.engine ?? 'MagicSVM',
      binarySha256: this.binary,
      operator: this.authority,
      actor,
      action,
      serial: rec?.serial ?? null,
      market: this.contract.market.toBase58(),
      vault: this.contract.vault.toBase58(),
      time: tx.ts,
      transaction: tx,
      release,
      settlement: save,
      marketDelegation: this.marketDelegation,
      recordDelegation: item?.delegation,
      preparation: item?.preparation,
      mint: rec?.mint,
      record: item?.address,
      start: performed ? item.start : undefined,
      taps: performed ? item.taps : undefined,
      playbackSeed: performed ? item.playbackSeed : undefined,
      assistReceipt: action === 'buy' ? item.evidence.assist : undefined,
      snapshot: {
        marketBefore: before?.market,
        auxBefore: before?.aux,
        auxAfter: before?.aux ? this.auxiliary(before.aux.map((a) => a.key)) : undefined,
        recordBefore: before?.bytes,
        marketAfter: stored(this.contract.market, ER),
        recordAfter: item ? stored(item.address, item.baseOnly ? BASE : ER) : undefined,
        vaultLamports: this.rt.get(this.contract.vault, BASE).lamports,
        vaultRent: this.rt.rent(this.rt.get(this.contract.vault, BASE).data.length),
        recordSynced:
          item && !item.baseOnly
            ? stored(item.address, BASE) === stored(item.address, ER)
            : undefined,
        marketSynced: stored(this.contract.market, BASE) === stored(this.contract.market, ER),
      },
    };
    const receipt = this.storage.issue(details);
    if (performed) rankSession(item.session, before.rec, actor, tx.ts, receipt);
    if (item) {
      if (change) item.story = { id: receipt, ...change.progress };
      if (minting) item.evidence.press = receipt;
      if (action === 'buy') item.evidence.sale = receipt;
      // The two recorded parts outlive a sale, listing or SPL transfer.
      // Follow the take, not the current owner. A repeated performance by
      // the same guest may contain the same notes but have a new signature.
      const voicesChanged =
        before?.rec &&
        ['lead', 'backing'].some(
          (part) => JSON.stringify(before.rec[part]) !== JSON.stringify(rec[part]),
        );
      if (voicesChanged || change?.feed.kind === 'cut' || (action === 'buy' && rec.sale.score)) {
        const prior = before.rec;
        const sources = [
          [performed ? prior.run : null, receipt],
          [prior.assist, item.evidence.assist],
          [prior.lead, item.evidence.lead],
          [prior.backing, item.evidence.backing],
        ];
        for (const voice of ['lead', 'backing']) {
          const take = rec[voice];
          const source =
            take.points &&
            sources.find(
              ([old, id]) =>
                id &&
                old?.player === take.player &&
                old.points === take.points &&
                old.notes.every((n, i) => n === take.notes[i]),
            );
          if (source) item.evidence[voice] = source[1];
          else delete item.evidence[voice];
        }
      }
      if (
        action === 'finish' &&
        rec.assist.player === actor &&
        rec.assist.points > 0 &&
        !rec.run.player &&
        rec.assist.points !== before?.rec?.assist.points
      )
        item.evidence.assist = receipt;
      if (!rec.assist.player) delete item.evidence.assist;
      item.evidence.latest = receipt;
      item.lastTx = summary(tx);
      if (!rec.run.player) {
        item.taps = [];
        delete item.start;
        delete item.playbackSeed;
      }
    }
    if (!boot) this.track(action, item, actor, tx, receipt, change?.feed);
    return { serial: rec?.serial ?? null, receipt, tx: this.latest };
  }
  auxiliary(addresses) {
    return addresses.map((raw) => {
      const account = this.rt.get(raw, BASE);
      return account ? toStored(account) : { key: publicKey(raw), absent: true };
    });
  }
  before(item, action, actor, recipient) {
    let aux;
    if (['withdraw', 'deposit'].includes(action)) aux = this.auxiliary([this.contract.vault, actor]);
    if (['withdrawToken', 'depositToken', 'sendToken'].includes(action)) {
      const { mint, custody } = edition(item.mint);
      aux = this.auxiliary([
        mint,
        custody,
        walletAddress(actor, mint),
        ...(action === 'sendToken' ? [walletAddress(recipient, mint)] : []),
      ]);
    }
    return {
      aux,
      market: this.rt.get(this.contract.market).data.toString('base64'),
      bytes: item
        ? this.rt.get(item.address, item.baseOnly ? BASE : ER).data.toString('base64')
        : undefined,
      rec: item ? this.read(item) : null,
    };
  }

  // Rebuild only accounts that were actually persisted. Never create
  // duplicate token balances or fresh user balances when a process restarts.
  restore(saved) {
    const { rt } = this;
    if (saved.schema !== 1 || saved.authority !== this.authority)
      throw Error('Unknown saved ledger schema or owner.');
    rt.sequence = saved.sequence;
    this.history = saved.history;
    this.latest = saved.latest;
    this.eventId = saved.eventId;
    for (const encoded of saved.accounts) rt.restore(fromStored(encoded));
    this.marketDelegation = this.delegate();
    for (const row of saved.records) {
      const item = row.externalOwner
        ? { ...row, baseOnly: true }
        : { ...row, delegation: this.delegate(row.mint) };
      const rec = this.read(item);
      if (rec.serial === 0 || this.records.has(rec.serial))
        throw Error('Invalid saved record number.');
      this.records.set(rec.serial, item);
    }
    this.tokenAccounts = new Set(saved.tokenAccounts);
  }
  persistNote(item, transaction) {
    if (!this.storage.dir) return this.persist();
    const delta = (address) => {
      const { key, data } = this.rt.get(address);
      return { key, data: data.toString('base64') };
    };
    this.storage.note({
      eventId: this.eventId,
      transaction,
      start: item.start.signature,
      market: delta(this.contract.market),
      record: delta(item.address),
    });
  }
  persist() {
    if (!this.storage.dir && !this.storage.retainMemory) return;
    const book = this.market();
    const accounts = [this.rt.get(this.contract.market), this.rt.get(this.contract.vault, BASE)];
    for (const item of this.records.values())
      accounts.push(
        this.rt.get(item.address, item.baseOnly ? BASE : ER),
        this.rt.get(item.mint, BASE),
        this.rt.get(item.custody, BASE),
      );
    for (const address of this.tokenAccounts) accounts.push(this.rt.get(address, BASE));
    for (const member of book.members.slice(1)) {
      const acc = this.rt.get(member.key, BASE);
      if (acc) accounts.push(acc);
    }
    const snapshot = {
      schema: 1,
      authority: this.authority,
      sequence: this.rt.sequence,
      eventId: this.eventId,
      history: this.history,
      latest: this.latest,
      records: Array.from(this.records.values()),
      tokenAccounts: [...this.tokenAccounts],
      accounts: accounts.filter(Boolean).map(toStored),
    };
    this.storage.save(snapshot);
  }
  tokenOwner(item, nextOwner) {
    if (nextOwner) {
      const address = walletAddress(nextOwner, item.mint);
      this.tokenAccounts.add(address.toBase58());
    }
    item.externalOwner = nextOwner;
  }
  audit() {
    const book = this.market();
    if (
      book.authority !== this.authority ||
      book.issued !== this.records.size ||
      book.members.reduce((sum, m) => sum + m.balance, 0) !== book.deposits ||
      new Set(book.members.map((m) => m.key)).size !== book.members.length
    )
      throw Error('Saved book does not balance.');
    const vault = this.rt.get(this.contract.vault, BASE);
    if (
      vault.owner !== PROGRAM.toBase58() ||
      vault.lamports - this.rt.rent(vault.data.length) < book.deposits * LAMPORTS_PER_UNIT
    )
      throw Error('The SOL vault is not fully funded.');
    for (const item of this.records.values()) {
      const rec = this.read(item);
      const { address, custody } = edition(item.mint);
      if (
        rec.authority !== this.authority ||
        rec.mint !== item.mint ||
        rec.address !== address.toBase58() ||
        rec.custody !== custody.toBase58() ||
        rec.external !== !!item.externalOwner ||
        rec.lanes.join('') !== chart(rec.prices).join('')
      )
        throw Error('Record integrity check failed.');
      const mintAccount = this.rt.get(rec.mint, BASE),
        ownerAccount = this.rt.get(rec.custody, BASE);
      const mint = MintLayout.decode(mintAccount.data);
      const held = AccountLayout.decode(ownerAccount.data);
      const tokenProgram = TOKEN_PROGRAM_ID.toBase58();
      if (
        mintAccount.owner !== tokenProgram ||
        ownerAccount.owner !== tokenProgram ||
        mint.supply !== 1n ||
        mint.decimals ||
        mint.mintAuthorityOption ||
        mint.freezeAuthorityOption ||
        !held.owner.equals(address) ||
        held.mint.toBase58() !== item.mint ||
        held.amount !== (rec.external ? 0n : 1n)
      )
        throw Error('Token supply or custody check failed.');
      if (rec.external) {
        const ata = walletAddress(item.externalOwner, item.mint);
        const account = this.rt.get(ata, BASE);
        const token = AccountLayout.decode(account.data);
        if (
          account.owner !== tokenProgram ||
          token.amount !== 1n ||
          !token.owner.equals(key(item.externalOwner)) ||
          token.mint.toBase58() !== item.mint
        )
          throw Error('External token does not match the owner.');
      }
    }
    return true;
  }
}
