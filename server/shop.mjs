import { head } from './lineage.mjs';
import { randomBytes } from 'node:crypto';
import { PublicKey } from '@solana/web3.js';
import { Ledger, summary } from './ledger.mjs';
import { BASE, ER } from './runtime.mjs';
import { key, RuleError, titleBytes } from './codec.mjs';
import { validSignature } from './storage.mjs';
import { ARCHIVES, PROGRAM } from './instructions.mjs';
import { GIFT, LAMPORTS_PER_UNIT, tapIntent, validListing } from '../shared/rules.js';

const token = () => randomBytes(16).toString('base64url');
const PRESS = ['press', 'press_archive'];
const PLAY = ['start', 'list', 'gift', 'finish', 'buy'];
const CASH = ['withdraw', 'deposit'];
const TOKEN = ['withdrawToken', 'depositToken', 'sendToken'];
const bad = (message, code = 'Input', status = 400) => {
  throw new RuleError(message, code, status);
};
function signerAddress(value) {
  if (typeof value !== 'string' || value.length < 32 || value.length > 44) bad('Invalid player key.');
  const address = key(value);
  if (!PublicKey.isOnCurve(address.toBytes()) || address.toBase58() !== value)
    bad('Invalid player address.');
  return address;
}
function signatureOf(input) {
  if (typeof input !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(input))
    bad('Expected a player signature.', 'Signature', 403);
  const decoded = Buffer.from(input, 'base64');
  if (decoded.toString('base64') !== input) bad('Invalid signature encoding.', 'Signature', 403);
  return decoded;
}

export class Shop extends Ledger {
  constructor(opts = {}) {
    super(opts);
    this.requests = new Map();
    this.pings = new Map();
    this.onChange = opts.onChange ?? (() => {});
  }
  timeProbe() {
    const ms = this.now(),
      id = token();
    if (this.pings.size >= 512) this.pings.delete(this.pings.keys().next().value);
    this.pings.set(id, ms);
    return { ms, id };
  }
  latency(id, now) {
    if (!this.pings.has(id)) return 0;
    const delta = now - this.pings.get(id);
    this.pings.delete(id);
    if (delta < 0 || delta > 1500) return 0;
    return Math.min(135, Math.round(delta / 2));
  }
  trim() {
    const ms = this.now();
    for (const [id, request] of this.requests)
      if (ms > request.expires) {
        this.requests.delete(id);
        if (request.slot?.item.preparation) this.blank.push(request.slot);
      }
    if (this.requests.size >= 128) bad('Too many pending requests. Please retry.', 'Limit', 429);
  }
  checkLivePress(book, asset) {
    if (!this.feed(book).ready)
      bad('The live press needs 32 recent quotes. Try an archive cut.', 'Warming', 409);
    if (book.liveEnd[asset] === book.tape.at(-1).ms)
      bad('Another listener just pressed this moment. Try again.', 'DuplicatePress', 409);
  }
  prepare(input) {
    this.trim();
    const ms = this.now();
    const { actor, action, serial } = input;
    const player = signerAddress(actor);
    if (actor === this.authority) bad('The house is not a guest account.', 'Actor', 403);
    const book = this.market();
    const member = book.members.find((m) => m.key === actor);
    const data = input.params;
    if (!data || typeof data !== 'object' || Array.isArray(data)) bad('Invalid action data.');
    const params = { ...data };
    if (
      (PRESS.includes(action) || action === 'list') &&
      !(params.ask === 0 && params.minimum === 0) &&
      !validListing(params.ask, params.minimum)
    )
      bad('Use whole credits and a spread of at least 2 cr.', 'Terms');
    if (!member && action !== 'join')
      bad('Connect this guest to the room first.', 'UnknownGuest', 403);
    let layer = ER,
      ixs,
      item = null,
      slot = null;
    if (action === 'join') {
      if (member) bad('This guest is already in the room.', 'DuplicateGuest', 409);
      if (book.members.length >= 128) bad('This room has reached 128 guests.', 'Capacity', 409);
      ixs = this.contract.join(player, GIFT);
    } else if (CASH.includes(action)) {
      const { amount, nonce } = params;
      const withdraw = action === 'withdraw';
      if (nonce !== member.cashNonce) bad('Balance changed. Review the amount.', 'Replay', 409);
      if (!Number.isSafeInteger(amount) || amount < 1) bad('Enter a positive amount.');
      if (withdraw && amount > member.balance) bad('Not enough shop credits.', 'Balance', 409);
      const after = this.wallet(actor) + (withdraw ? 1 : -1) * amount * LAMPORTS_PER_UNIT;
      if (after < 0) bad('Not enough test SOL in the wallet.', 'Balance', 409);
      if (after > 0 && after < this.cashMinimum())
        bad('Leave the minimum wallet balance or move the full amount.', 'Rent', 409);
      ixs = this.contract.bank(player, withdraw, amount, nonce);
      layer = BASE;
    } else if (PRESS.includes(action)) {
      titleBytes(params.title);
      if (
        !Number.isInteger(params.mix) ||
        params.mix < 0 ||
        params.mix > 2 ||
        !Number.isInteger(params.artwork) ||
        params.artwork < 0 ||
        params.artwork > 7
      )
        bad('Unknown sound or sleeve.', 'Metadata');
      if (!Number.isInteger(params.asset) || params.asset < 0 || params.asset > 2)
        bad('Unknown price source.');
      if (action === 'press') {
        this.checkLivePress(book, params.asset);
      } else {
        if (
          !Number.isInteger(params.index) ||
          book.used[params.index] ||
          ARCHIVES[params.index]?.asset !== params.asset
        )
          bad('Pick another archived cut.', 'Archive', 409);
      }
      // No token is issued until the player has signed the exact press.
      slot = this.blankRecord();
      item = slot.item;
      ixs = this.contract.play(player, item.mint, action, params, ms);
    } else if (PLAY.includes(action) || TOKEN.includes(action)) {
      item = this.entry(serial);
      const record = this.read(item);
      if (record.revision !== params.revision)
        bad('This record has changed. Check the latest price.', 'Revision', 409);
      if (['gift', 'sendToken'].includes(action)) {
        signerAddress(params.recipient);
        if (
          params.recipient === actor ||
          params.recipient === this.authority ||
          !book.members.some((m) => m.key === params.recipient)
        )
          bad('Use a different guest address from this store.', 'Recipient');
      }
      if (action === 'start') params.lag = this.latency(input.ping, ms);
      if (action === 'buy' && typeof params.played !== 'boolean')
        bad('A purchase must specify the offer.');
      if (!TOKEN.includes(action)) {
        ixs = this.contract.play(player, item.mint, action, params, ms);
      } else {
        layer = BASE;
        if (action === 'withdrawToken') {
          if (record.external || actor !== record.owner || record.ask || record.run.until > ms)
            bad('Only the owner of an idle, unlisted record can take it out.', 'Owner', 409);
        } else if (!record.external || item.externalOwner !== actor) {
          bad('This token is not in your wallet.', 'TokenOwner', 409);
        }
        ixs =
          action === 'sendToken'
            ? this.contract.sendToken(player, item.mint, params.recipient)
            : this.contract.moveToken(player, item.mint, action === 'withdrawToken', params.revision);
      }
    } else bad('Unknown shop action.');
    const transaction = this.rt.tx(layer, ixs, action);
    const message = transaction.serializeMessage();
    const id = token();
    const expires = ms + (PLAY.includes(action) ? 1450 : 10000);
    this.requests.set(id, {
      action,
      actor,
      player,
      serial,
      slot,
      item,
      layer,
      transaction,
      params,
      expires,
    });
    return {
      id,
      ms,
      expires,
      layer,
      mint: item?.mint ?? null,
      lag: params.lag,
      message: message.toString('base64'),
    };
  }
  authorize({ id, signature }) {
    const entry = this.requests.get(id);
    if (!entry || entry.expires < this.now())
      bad('The signing request expired. Please try again.', 'Timeout', 409);
    this.requests.delete(id);
    const { player, transaction } = entry;
    try {
      const sig = signatureOf(signature);
      if (!validSignature(player, transaction.serializeMessage(), sig))
        bad('That signature did not match this action.', 'Signature', 403);
      // A press signs the market, not the quotes. Check for a disconnect
      // or a competing capture during signing, before funding the mint.
      if (entry.action === 'press') this.checkLivePress(this.market(), entry.params.asset);
      transaction.addSignature(player, sig);
    } catch (error) {
      if (entry.slot?.item.preparation) this.blank.push(entry.slot);
      throw error;
    }
    return entry;
  }
  complete(payload) {
    const { action, actor, slot, item, layer, transaction, params } = this.authorize(payload);
    const submit = () => this.rt.submit(layer, transaction, action);
    let before = this.before(slot ? null : item, action, actor, params.recipient);
    if (item && !slot && before.rec.revision !== params.revision)
      bad('The offer changed while you were signing.', 'Revision', 409);
    const outcome = { action, actor, item, before, mode: params.mode };
    if (slot) {
      this.mintBlank(slot);
      outcome.before = this.before(item, action, actor);
    }
    try {
      if (CASH.includes(action)) {
        Object.assign(outcome, this.withBase('market', null, submit));
      } else if (action === 'withdrawToken' || action === 'depositToken') {
        Object.assign(outcome, this.withBase('record', item, submit));
        this.tokenOwner(item, action === 'withdrawToken' ? actor : null);
      } else if (action === 'sendToken') {
        outcome.tx = submit();
        this.tokenOwner(item, params.recipient);
      } else {
        outcome.tx = submit();
        if (action !== 'start') {
          const kind = !item ? 'market' : ['list', 'gift'].includes(action) ? 'record' : 'both';
          outcome.save = this.checkpoint(kind, item);
        }
      }
    } catch (e) {
      if (slot && !outcome.tx && slot.item.preparation) this.blank.push(slot);
      throw e;
    }
    const receipt = this.recordEvent(outcome);
    this.persist();
    this.onChange('state');
    return {
      ...receipt,
      now: this.now(),
      eventId: this.eventId,
      record: item ? this.publicRecord(item) : null,
    };
  }
  authorizeTap({ actor, serial, revision, startsAt, index, lane, signature }) {
    const ms = this.now();
    const player = signerAddress(actor);
    const item = this.entry(serial);
    const record = this.read(item);
    if (
      record.revision !== revision ||
      record.run.player !== actor ||
      record.run.startsAt !== startsAt
    )
      bad('That play has ended or belongs to a different player.', 'Player', 409);
    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index > 31 ||
      !Number.isInteger(lane) ||
      lane < 0 ||
      lane > 3
    )
      bad('Invalid note.');
    const sig = signatureOf(signature);
    const bytes = tapIntent(
      PROGRAM.toBytes(),
      key(item.address).toBytes(),
      revision,
      startsAt,
      index,
      lane,
    );
    if (!validSignature(player, bytes, sig)) bad('Invalid note signature.', 'Signature', 403);
    return {
      item,
      actor,
      serial,
      revision,
      ixs: this.contract.tap(player, item.mint, { revision, startsAt, index, lane }, ms, sig),
    };
  }
  tap(payload) {
    const request = this.authorizeTap(payload);
    return this.confirmTap(request, this.rt.send(ER, request.ixs, 'tap'));
  }
  confirmTap({ item, actor, serial, revision }, tx) {
    this.recordEvent({ action: 'tap', actor, item, tx });
    const updated = this.read(item);
    this.persistNote(item, tx);
    const answer = {
      eventId: this.eventId,
      serial,
      revision,
      run: updated.run,
      now: this.now(),
      tx: summary(tx),
    };
    this.onChange('tap', answer);
    return answer;
  }
  publicRecord(item) {
    const rec = this.read(item);
    return {
      ...rec,
      externalOwner: item.externalOwner,
      proof: { ...item.evidence },
      story: head(item),
      session: item.session,
      lastTx: item.lastTx,
      startTx: item.start ? summary(item.start) : null,
      tapCount: item.taps.length,
    };
  }
  state() {
    const book = this.market();
    return {
      now: this.now(),
      eventId: this.eventId,
      operator: this.authority,
      program: PROGRAM.toBase58(),
      market: this.contract.market.toBase58(),
      vault: this.contract.vault.toBase58(),
      binary: this.binary,
      cluster: this.rt.cluster,
      validator: this.rt.validator.toBase58(),
      deposits: book.deposits,
      minimumRent: this.cashMinimum(),
      txCount: this.rt.sequence,
      trades: book.tradeCount,
      latest: this.latest,
      checkpoint: this.saved,
      players: book.members.slice(1).map((m) => ({ ...m, wallet: this.wallet(m.key) })),
      recordings: ARCHIVES.flatMap(({ asset, firstMs }, index) =>
        book.used[index] ? [] : [{ index, asset, firstMs }],
      ),
      feed: this.feed(book),
      records: [...this.records.values()].map((item) => this.publicRecord(item)),
      history: this.history,
    };
  }
}
