import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { DELEGATION_PROGRAM_ID } from '@magicblock-labs/ephemeral-rollups-sdk';
import { Storage } from '../storage.mjs';
import { Shop } from '../shop.mjs';
import { RpcRuntime, until } from './runtime.mjs';
import { BASE, ER } from '../runtime.mjs';
import { key, RuleError } from '../codec.mjs';
import { STOCK, summary } from '../ledger.mjs';
import { ARCHIVES, PROGRAM } from '../instructions.mjs';
import { settlementAt, checkSettlement } from './settlement.mjs';

const PROGRAM_ID = PROGRAM.toBase58(),
  DELEGATED = DELEGATION_PROGRAM_ID.toBase58();
const ata = (wallet, mint) => getAssociatedTokenAddressSync(key(mint), key(wallet));
const pub = (address) => key(address).toBase58();

// This optional room is backed by a live local RPC pair, including the
// delegation program and a validator in ephemeral mode. No imported account
// state from a previous MagicSVM session is used to construct this market.
export class RpcShop extends Shop {
  static async open(stack, stock = STOCK) {
    const storage = new Storage();
    const runtime = new RpcRuntime(stack, storage.operator);
    await runtime.boot();
    return this.initialize(storage, runtime, stock);
  }
  static async initialize(storage, runtime, stock, funding) {
    const room = new RpcShop({ storage, runtime, defer: true });
    if (funding !== undefined) room.funding = funding;
    room.tail = Promise.resolve();
    room.commits = new Map();
    room.confirmations = new Map();
    room.initialization = await runtime.send(
      BASE,
      room.contract.initialize(room.funding),
      'initialize',
    );
    await runtime.read(BASE, [room.contract.market, room.contract.vault]);
    room.marketDelegation = await room.delegateAccount();
    for (const [title, artwork, mix, ask, minimum, index] of stock) {
      await room.openRecord({
        title,
        artwork,
        mix,
        ask: ask * 100,
        minimum: minimum * 100,
        index,
        asset: ARCHIVES[index].asset,
      });
    }
    room.audit();
    return room;
  }
  queue(fn) {
    const next = this.tail.then(fn);
    this.tail = next.catch(() => {});
    return next;
  }
  async prepare(input) {
    await this.rt.heads();
    return super.prepare(input);
  }
  async delegateAccount(item = null) {
    const { rt, contract: c } = this;
    const addr = item ? item.address : c.market;
    const label = item ? 'delegate-record' : 'delegate-market';
    const returning = item?.baseOnly || (!item && !!this.marketDelegation);
    if (returning) {
      // A release and a new delegation in the same slot can collapse into a
      // single subscription update. Give the validator a distinct base slot
      // for each transition, then re-establish its account subscription.
      const base = rt.connections[BASE];
      const slot = await base.getSlot();
      await until(async () => (await base.getSlot()) >= slot + 2, 'Base did not advance.');
      await rt.read(ER, [addr]);
    }
    const delegation = await rt.send(BASE, c.delegate(rt.validator, item?.mint), label);
    await until(
      async () => {
        const [base] = await rt.read(BASE, [addr]);
        if (base?.owner !== DELEGATED) return false;
        const [active] = await rt.read(ER, [addr]);
        return active?.owner === PROGRAM_ID && active.data.equals(base.data);
      },
      'Timed out waiting for ' + label,
      rt.cluster === 'devnet' ? 40_000 : 9000,
      rt.cluster === 'devnet' ? 700 : 35,
    );
    if (returning) {
      // Byte equality and a new slot do not imply write access. Simulate a
      // signed audit without mutating accounts or burning a guest signature.
      const probe = c.audit(item?.mint ?? null);
      await until(
        () => rt.canWrite(probe, item ? 'audit-record' : 'audit-market'),
        'Delegation is visible but not writable.',
        10_000,
        110,
      );
    }
    this.commits.set(pub(addr), 0);
    this.confirmations.set(pub(addr), delegation);
    if (item) delete item.baseOnly;
    return delegation;
  }
  async issue(slot) {
    if (slot.item.preparation) return;
    const { rt } = this;
    const { keypair, item } = slot;
    item.preparation = await rt.send(
      BASE,
      this.contract.prepare(keypair.publicKey, rt.rent(82)),
      'prepare',
      [keypair],
    );
    await rt.read(BASE, [item.address, item.mint, item.custody]);
    item.delegation = await this.delegateAccount(item);
    delete slot.keypair;
  }
  async openRecord(fields) {
    const slot = this.blankRecord();
    await this.issue(slot);
    const item = slot.item,
      action = 'press_archive';
    const before = this.before(item, action, this.authority);
    const ixs = this.contract.play(this.rt.authority, item.mint, action, fields, this.now());
    const tx = await this.rt.send(ER, ixs, action);
    await this.rt.read(ER, [this.contract.market, item.address]);
    const save = await this.flush('both', item);
    this.recordEvent({ action, item, tx, save, before, actor: this.authority, boot: true });
  }
  async flush(kind, item = null, release = false) {
    const { contract: c, rt } = this;
    const affected =
      kind === 'market' ? [c.market] : kind === 'record' ? [item.address] : [c.market, item.address];
    const addresses = affected.map(pub);
    const initial = addresses.map((a) => rt.get(a, ER).data);
    const op = (release ? 'release-' : 'save-') + kind;
    const receipt = await rt.send(ER, c.save(kind, release, item?.mint), op);
    const owner = release ? PROGRAM_ID : DELEGATED;
    await until(
      async () => {
        const saved = await rt.read(BASE, addresses);
        return saved.every((row, i) => row?.owner === owner && row.data.equals(initial[i]));
      },
      'Base layer did not confirm ' + op,
      rt.cluster === 'devnet' ? 65_000 : 15_000,
      rt.cluster === 'devnet' ? 750 : 35,
    );
    const rpc = rt.connections.base;
    const prev = this.confirmations.get(addresses[0]);
    const observed = await until(
      async () => {
        const [latest] = await rpc.getSignaturesForAddress(
          key(addresses[0]),
          { limit: 1 },
          'confirmed',
        );
        if (!latest || latest.err || latest.slot < prev.slot || latest.signature === prev.signature)
          return false;
        const tx = await settlementAt(rpc, latest.signature);
        if (!tx || tx.slot !== latest.slot) return false;
        checkSettlement(tx, addresses, rt.validator.toBase58(), release);
        return tx;
      },
      'The commit signature did not appear for ' + op,
      rt.cluster === 'devnet' ? 35_000 : 10_000,
      rt.cluster === 'devnet' ? 850 : 45,
    );
    receipt.observedBase = observed;
    for (const addr of addresses) this.confirmations.set(addr, observed);
    this.saved = summary(receipt);
    for (const addr of addresses) this.commits.set(addr, (this.commits.get(addr) ?? 0) + 1);
    return receipt;
  }

  // An ordinary delegation has a ten-commit allowance. Rotate before hitting
  // that limit. A release and the new delegation both land on the base chain.
  async renew(kind, item) {
    const list = kind === 'market' ? [null] : kind === 'record' ? [item] : [null, item];
    for (const row of list) {
      const address = row?.address ?? pub(this.contract.market);
      if ((this.commits.get(address) ?? 0) < 9) continue;
      await this.flush(row ? 'record' : 'market', row, true);
      // The audit both reconciles escrow and increments an on-chain counter.
      // Identical account data can otherwise look ready before a new clone.
      await this.rt.send(
        BASE,
        this.contract.audit(row?.mint ?? null),
        row ? 'audit-record' : 'audit-market',
      );
      await this.rt.read(BASE, [address]);
      if (row) {
        row.baseOnly = true;
        row.delegation = await this.delegateAccount(row);
      } else this.marketDelegation = await this.delegateAccount();
    }
  }
  async baseAction(entry, outcome) {
    const { action, actor, params, item, transaction } = entry;
    const { contract: c, rt } = this;
    const submit = () => rt.submit(BASE, transaction, action);
    if (!item) {
      outcome.release = await this.flush('market', null, true);
      try {
        outcome.tx = await submit();
      } finally {
        await rt.read(BASE, [c.market, c.vault, actor]);
        this.marketDelegation = await this.delegateAccount();
      }
      return;
    }
    const withdraw = action === 'withdrawToken';
    if (withdraw) {
      outcome.release = await this.flush('record', item, true);
      item.baseOnly = true;
    }
    try {
      outcome.tx = await submit();
    } catch (error) {
      if (withdraw) item.delegation = await this.delegateAccount(item);
      throw error;
    }
    const recipient = action === 'sendToken' ? params.recipient : withdraw ? actor : null;
    await rt.read(BASE, [
      item.address,
      item.custody,
      ata(actor, item.mint),
      ...(action === 'sendToken' ? [ata(params.recipient, item.mint)] : []),
    ]);
    this.tokenOwner(item, recipient);
    if (action === 'depositToken') item.delegation = await this.delegateAccount(item);
  }
  complete(payload) {
    return this.queue(async () => {
      const request = this.authorize(payload);
      const { action, actor, params, item, slot, layer, transaction } = request;
      if (slot) await this.issue(slot);
      const before = this.before(item, action, actor, params.recipient);
      if (item && !slot && before.rec.revision !== params.revision)
        throw new RuleError('The record has changed. Check the latest offer.', 'Revision', 409);
      const outcome = { actor, item, action, before, mode: params.mode };
      let settled;
      if (layer === BASE) await this.baseAction(request, outcome);
      else {
        try {
          outcome.tx = await this.rt.submit(ER, transaction, action);
        } catch (e) {
          if (slot) this.blank.push(slot);
          throw e;
        }
        await this.rt.read(ER, [this.contract.market, ...(item ? [item.address] : [])]);
        if (action !== 'start') {
          const kind = !item ? 'market' : ['list', 'gift'].includes(action) ? 'record' : 'both';
          outcome.save = await this.flush(kind, item);
          settled = kind;
        }
      }
      const receipt = this.recordEvent(outcome);
      if (settled) await this.renew(settled, item);
      this.onChange('state');
      return {
        ...receipt,
        now: this.now(),
        eventId: this.eventId,
        record: item ? this.publicRecord(item) : null,
      };
    });
  }
  tap(payload) {
    const request = this.authorizeTap(payload);
    return this.queue(async () => {
      const tx = await this.rt.send(ER, request.ixs, 'tap');
      await this.rt.read(ER, [this.contract.market, request.item.address]);
      return this.confirmTap(request, tx);
    });
  }
}
