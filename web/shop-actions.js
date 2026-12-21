import { shareCard, recordCard } from './social.js';
import { verifiedEdition } from './edition.js';
import { saleCopy } from './portable-document.js';
import { credits, price, GIFT, LAMPORTS_PER_UNIT } from '../shared/rules.js';
import { esc, money, balanceOf, isActive, ownerOf } from './ui.js';
import {
  dataID,
  full,
  menu,
  receiptLink,
  panel,
  tip,
  recordBar,
  numericUnits,
  terms,
} from './pieces.js';
import {
  managePanel,
  purchasePanel,
  listPanel,
  changePanel,
  giftPanel,
  confirmGiftPanel,
  successPanel,
  sharePanel,
} from './collection.js';
import {
  settingsPanel,
  guestPanel,
  walletCredits,
  threshold,
  sol,
  bankPanel,
  walletResult,
  historyPanel,
} from './guest.js';
import { copyText } from './dialogs.js';
import { copyPractice } from './practice-share.js';

export class ShopActions {
  constructor({ room, sheet, prefs, settingsChanged, switched, settled }) {
    Object.assign(this, { room, sheet, prefs, settingsChanged, switched, settled });
  }

  owner(serial, revision) {
    const record = this.room.record(serial);
    if (!record || ownerOf(record) !== this.room.actor)
      throw Error('Ownership changed. Check your collection.');
    if (revision != null && record.revision !== Number(revision))
      throw Error('This record changed. Check the details and try again.');
    return record;
  }
  success(record, id, kind, recovered = false) {
    this.settled(record, kind);
    // Returning from another panel must not replay the purchase. All actions
    // are usable immediately, including during the brief sleeve reveal.
    let reveal =
      kind === 'buy' && !this.prefs.reduce && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.sheet.show(
      () => {
        const body = successPanel(this.room, record, id, kind, reveal, recovered);
        reveal = false;
        return body;
      },
      { reset: true },
    );
    const skip = this.sheet.$('[data-do=skip-reveal]');
    if (skip) setTimeout(() => this.finishReveal(skip), 2200);
  }
  finishReveal(skip) {
    if (!skip.isConnected) return;
    if (document.activeElement === skip)
      this.sheet.$('#dialog-title')?.focus({ preventScroll: true });
    skip.closest('.purchase-panel').classList.remove('revealing');
    skip.remove();
  }
  async buy({ record, expected, revision, played = false }, button) {
    const { room, sheet } = this;
    await sheet.write(button, async () => {
      const current = room.record(record.serial);
      if (!current || current.revision !== revision)
        throw Error('Offer changed. Check the price again.');
      const updated = price(
        current.ask,
        current.minimum,
        current.assist.points,
        played ? current.run.points : 0,
      ).total;
      if (updated !== expected) throw Error('Your quote changed. Review it again before buying.');
      if (balanceOf(room) < expected) throw Error('Not enough test credits.');
      const result = await room.act('buy', { played, expected, revision }, record.serial);
      this.success(result.record, result.receipt, 'buy', result.recovered);
    });
  }
  async change({ serial, revision, change }, button) {
    const { room, sheet } = this;
    await sheet.write(button, async () => {
      const r = this.owner(serial, revision);
      const mode = change === 'unlist' ? 'list' : change;
      if (!['list', 'withdrawToken', 'depositToken'].includes(mode)) throw Error('Unknown action.');
      const opts = { revision: r.revision };
      if (mode === 'list') Object.assign(opts, { ask: 0, minimum: 0 });
      await room.act(mode, opts, r.serial);
      const text =
        mode === 'list'
          ? 'Listing removed'
          : mode === 'withdrawToken'
            ? 'Token moved to your guest wallet'
            : 'Token returned to the store';
      sheet.show(() => managePanel(room, room.record(serial)), { reset: true });
      sheet.message(text + '.');
    });
  }
  async give({ serial, revision, recipient }, button) {
    const { room, sheet } = this;
    await sheet.write(button, async () => {
      const r = this.owner(serial, revision);
      const result = await room.act(
        r.external ? 'sendToken' : 'gift',
        { revision: r.revision, recipient },
        serial,
      );
      sheet.show(
        () =>
          panel(
            'Transfer complete',
            `${recordBar(room, result.record)}
        ${tip('The new owner can now find this record in My records.', 'success')}
        ${menu(receiptLink(result.receipt, 'Transfer receipt'))}
        ${full('close', 'Done', 'check')}`,
          ),
        { reset: true },
      );
    });
  }

  // Capture FormData before locking the controls. Disabled fields are
  // excluded by browser form serialization.
  async submit(form, values, button) {
    const { room, sheet } = this;
    const serial = Number(form.dataset.serial);
    const revision = Number(form.dataset.revision);
    const nonce = Number(form.dataset.nonce);
    switch (form.dataset.form) {
      case 'list': {
        const r = this.owner(serial, revision);
        const data = terms(values);
        return sheet.write(button, async () => {
          const result = await room.act('list', { revision, ...data }, serial);
          sheet.show(
            () =>
              panel(
                'Listed for sale',
                `${recordBar(room, result.record)}
            ${tip(`Listed at ${money(data.ask)}. You’ll receive at least ${money(data.minimum)} if it sells.`, 'success')}
            ${full('share', 'Invite a buyer', 'share', 'primary', dataID(r))}
            ${full('select', 'View in store', 'crate', 'outline', dataID(r))}
            ${menu(receiptLink(result.receipt, 'Listing receipt'))}`,
              ),
            { reset: true },
          );
        });
      }
      case 'gift': {
        const r = this.owner(serial, revision);
        const recipient = values.get('recipient');
        if (!room.state.players.some((m) => m.key === recipient && m.key !== room.actor))
          throw Error('Choose another guest from this store.');
        return sheet.show((back) => confirmGiftPanel(room, r, recipient, back), { push: true });
      }
      case 'cash': {
        if (!room.player || room.player.cashNonce !== nonce)
          throw Error('Your wallet changed. Check your new balance before continuing.');
        const amount = numericUnits(values.get('amount'));
        const direction = form.dataset.direction;
        const available = direction === 'withdraw' ? room.player.balance : walletCredits(room);
        if (!Number.isSafeInteger(amount) || amount < 1 || amount > available)
          throw Error('Enter an available amount using up to two decimals.');
        const after = walletCredits(room) + (direction === 'withdraw' ? amount : -amount);
        if (after > 0 && after < threshold(room))
          throw Error(`The wallet needs at least ${credits(threshold(room))} cr or a zero balance.`);
        return sheet.write(button, async () => {
          const result = await room.act(direction, { amount, nonce });
          sheet.show(() => walletResult(room, result.receipt), { reset: true });
        });
      }
      default:
        throw Error('Unknown form.');
    }
  }

  updateField(el) {
    const { room, sheet, prefs } = this;
    const form = el.form;
    if (el.dataset.pref) {
      const setting = el.dataset.pref;
      if (setting === 'volume') {
        prefs.volume = el.valueAsNumber;
        const output = sheet.$('[data-volume]');
        if (output) output.textContent = prefs.volume + '%';
      } else if (['silent', 'reduce', 'captions'].includes(setting)) prefs[setting] = el.checked;
      this.settingsChanged();
    }
    if (form?.dataset.form === 'list') {
      const display = form.querySelector('[data-half]');
      try {
        const { ask, minimum } = terms(new FormData(form));
        display.innerHTML = money(price(ask, minimum, 0, 32).total);
      } catch {
        display.textContent = '—';
      }
    }
    if (form?.dataset.form === 'gift') {
      const output = form.querySelector('.recipient');
      output.hidden = !el.value;
      output.innerHTML = 'Send to <code>' + esc(el.value) + '</code>';
    }
    if (form?.dataset.form === 'cash') {
      const units = numericUnits(el.value);
      const after = walletCredits(room) + (form.dataset.direction === 'withdraw' ? units : -units);
      const display = form.querySelector('[data-wallet-next]');
      display.textContent =
        Number.isSafeInteger(after) && after >= 0 ? sol(after * LAMPORTS_PER_UNIT) : '—';
      display.style.color =
        after < 0 || (after > 0 && after < threshold(room)) ? 'var(--danger)' : '';
    }
  }

  async click(cmd, el, serial) {
    const { room, sheet, prefs } = this;
    const opts = el.dataset;
    const push = { push: true };
    const current = () => room.record(serial);
    switch (cmd) {
      case 'skip-reveal':
        return this.finishReveal(el);
      case 'close':
        return sheet.close();
      case 'previous':
        return sheet.previous();
      case 'copy': {
        await copyText(opts.copy);
        return sheet.message('Copied to clipboard.');
      }
      case 'copy-invite':
        return sheet.message(await copyPractice(el));
      case 'share-card': {
        const r = current();
        if (!r || !opts.proof || opts.proof !== r.proof.latest)
          throw Error('The record has changed. Open its current share panel.');
        return shareCard(async () => {
          const { data, checked } = await verifiedEdition(room, r);
          const { cover } = await saleCopy({ edition: data, record: r }, false);
          return recordCard(checked, data, cover);
        });
      }
      case 'share':
        return sheet.show((back) => sharePanel(room, current(), back), push);
      case 'manage':
        return sheet.show((back) => managePanel(room, current(), back), push);
      case 'list':
        return sheet.show((back) => listPanel(room, this.owner(serial), back), push);
      case 'buy':
        if (isActive(current(), room.now()) || ownerOf(current()) === room.actor || !current().ask)
          throw Error('This record is no longer available.');
        return sheet.show((back) => purchasePanel(room, current(), back), push);
      case 'confirm-buy':
        return this.buy(
          { record: current(), expected: Number(opts.expected), revision: Number(opts.revision) },
          el,
        );
      case 'withdrawToken':
      case 'depositToken':
      case 'unlist':
        return sheet.show((back) => changePanel(room, this.owner(serial), cmd, back), push);
      case 'execute-change':
        return this.change({ serial, revision: opts.revision, change: opts.change }, el);
      case 'gift':
        return sheet.show((back) => giftPanel(room, this.owner(serial), back), push);
      case 'refresh-gift':
        return sheet.write(el, async () => {
          await room.refresh();
          sheet.show((back) => giftPanel(room, this.owner(serial), back));
        });
      case 'confirm-gift':
        return this.give({ serial, revision: opts.revision, recipient: opts.recipient }, el);
      case 'profile':
        return sheet.show((back) => guestPanel(room, back), push);
      case 'settings':
        return sheet.show((back) => settingsPanel(room, prefs, back), push);
      case 'switch': {
        const slot = Number(opts.slot);
        if (slot === room.guest.slot) return;
        return sheet.write(el, async () => {
          await room.switch(slot);
          this.switched();
          sheet.show(() => guestPanel(room), { reset: true });
        });
      }
      case 'enroll': {
        return sheet.write(el, async () => {
          await room.enroll();
          sheet.show((back) => guestPanel(room, back));
          sheet.message(
            'Guest ' + room.guest.slot + ' joined with ' + credits(GIFT) + ' test credits.',
          );
        });
      }
      case 'history':
      case 'history-tab': {
        const scope = opts.scope === 'mine' ? 'mine' : 'all';
        return sheet.show((back) => historyPanel(room, scope, back), { push: cmd === 'history' });
      }
      case 'bank':
      case 'bank-tab': {
        const direction = opts.direction || (!room.player.balance ? 'deposit' : 'withdraw');
        return sheet.show((back) => bankPanel(room, direction, back), { push: cmd === 'bank' });
      }
      case 'max-cash': {
        const input = sheet.$('#cash-amount');
        input.value = opts.max;
        return this.updateField(input);
      }
      case 'sync':
        return sheet.write(el, async () => {
          await room.sync();
          sheet.$('[data-ping]').textContent = Math.round(room.latency) + ' ms';
        });
      default:
        throw Error('This feature is not available.');
    }
  }
}
