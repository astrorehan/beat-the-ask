import { diagnosticPanel } from './performance.js';
import { credits, GIFT, LAMPORTS_PER_UNIT } from '../shared/rules.js';
import { action, avatar, esc, clip, icon, money, balanceOf, ownerOf, excerpt, coin } from './ui.js';
import {
  panel,
  pair,
  line,
  tip,
  attr,
  one,
  full,
  menu,
  menuItem,
  rowButtons,
  otherGuest,
  textAction,
  submit,
  keyButton,
  checked,
  dataID,
} from './pieces.js';

export const walletCredits = (room) => (room.player?.wallet ?? 0) / LAMPORTS_PER_UNIT;
export const sol = (lamports) => ((lamports ?? 0) / 1e9).toFixed(9).replace(/\.?0+$/, '') + ' SOL';
export const threshold = (room) => Math.ceil(room.state.minimumRent / LAMPORTS_PER_UNIT);
export const publicCluster = (state) =>
  state.cluster === 'local-rpc' ? 'Surfpool + MagicBlock ER' : 'MagicSVM';
export const ACTION_NAMES = {
  join: 'Joined the store',
  withdraw: 'Moved credits to wallet',
  deposit: 'Deposited test SOL',
  press: 'Pressed live',
  press_archive: 'Pressed from archive',
  list: 'Changed listing',
  gift: 'Gave a record',
  finish: 'Finished a session',
  buy: 'Bought a record',
  withdrawToken: 'Withdrew an SPL token',
  depositToken: 'Returned an SPL token',
  sendToken: 'Sent an SPL token',
};
export const actionName = (cmd) => ACTION_NAMES[cmd] || cmd;
const slotButton = (room, slot) =>
  action(
    'switch',
    avatar(slot, 26) + 'Guest ' + slot,
    'slot-btn',
    `data-slot="${slot}" aria-pressed="${slot === room.guest.slot}"`,
  );

export function guestPanel(room, back) {
  const { actor, guest, state, player } = room;
  const held = player?.active && player.until > room.now() ? room.record(player.active) : null;
  const counts = state.records.filter((r) => ownerOf(r) === actor);
  const wallet = counts.filter((r) => r.external).length;
  const creditLabel = player ? 'Shop balance' : 'Starting credits';
  const items = [
    held
      ? menuItem(
          'return',
          'play',
          'Resume ' + esc(held.title),
          'A session is in progress.',
          dataID(held),
        )
      : '',
    menuItem(
      'collection',
      'shelf',
      'My records',
      `${counts.length} owned · ${wallet} in guest wallet`,
    ),
    player
      ? menuItem(
          'bank',
          'swap',
          'Move test credits',
          `${sol(player.wallet)} in wallet · Local network`,
        )
      : '',
    menuItem(
      'history',
      'receipt',
      'My activity',
      'View transactions and signed receipts.',
      attr('scope', 'mine'),
    ),
    menuItem('settings', 'settings', 'Play settings', 'Sound, motion and timing.'),
  ];
  return panel(
    'Guest wallet',
    `<div class="segmented" role="group" aria-label="Choose a guest profile">${slotButton(room, 1)}${slotButton(room, 2)}</div>
    <div class="wallet-face" data-guest="${guest.slot}">
      <div class="row-between"><span>${creditLabel}</span>${keyButton(actor, 'guest address', 4)}</div>
      <strong style="--digits:${credits(balanceOf(room)).length}">${coin}${money(balanceOf(room))}</strong>
      <div class="row-between">
        <span>${guest.persistent ? 'Saved on this browser' : 'This tab only'}</span><small>LOCAL TEST</small>
      </div>
    </div>
    ${player ? '' : `<p class="hint">Join to receive a record or claim ${credits(GIFT)} free test credits. Your first play or purchase also joins automatically.</p>${full('enroll', 'Join store', 'enter')}`}
    ${!guest.persistent ? tip('This browser could not save a guest key. Reloading or closing the tab loses access to this profile.', 'error') : ''}
    ${menu(...items)}
    ${otherGuest(room)}
    <p class="hint">Two independent guest keys on this device. Only use local test assets. Never send real tokens here.${guest.persistent ? ' Clearing site data removes the keys.' : ''}</p>`,
    { back },
  );
}

export function bankPanel(room, direction, back) {
  const outgoing = direction === 'withdraw';
  const wallet = walletCredits(room);
  const active = (key) => attr('direction', key) + ` aria-pressed="${direction === key}"`;
  const min = threshold(room);
  const limit = outgoing ? room.player.balance : wallet;
  const guess = outgoing ? Math.min(10000, limit) : limit;
  const next = wallet + (outgoing ? 1 : -1) * guess;
  const hint = outgoing
    ? `Move shop credits to your guest wallet as local test SOL.`
    : 'Move local test SOL from this guest wallet back into the shop.';
  return panel(
    'Move test credits',
    `
    <div class="segmented" role="group" aria-label="Transfer direction">
      ${action('bank-tab', 'Withdraw', '', active('withdraw'))}
      ${action('bank-tab', 'Deposit', '', active('deposit'))}
    </div>
    ${pair([
      line('Shop balance', money(room.player.balance)),
      line('Guest wallet', sol(room.player.wallet)),
      line('Rate', '1 cr = 0.00001 SOL'),
    ])}
    <p>${hint}</p>
    ${
      limit > 0
        ? `<form class="form-stack" data-form="cash" data-direction="${direction}" data-nonce="${room.player.cashNonce}">
      <label class="field" for="cash-amount">
        <span class="row-between"><span>Amount in credits</span>${textAction('max-cash', 'Max ' + credits(limit), attr('max', credits(limit)))}</span>
        <span class="num"><input type="number" inputmode="decimal" id="cash-amount" name="amount" min="0.01" max="${credits(limit)}" step="0.01" required value="${credits(guess)}"><span>cr</span></span>
      </label>
      <div class="list-quote"><span>Wallet after</span><strong data-wallet-next>${sol(next * LAMPORTS_PER_UNIT)}</strong></div>
      <p class="hint">The wallet must hold at least ${credits(min)} cr worth of test SOL for account rent, or be empty. ${outgoing ? 'Only local test SOL can be withdrawn.' : 'Use Max to deposit the full balance.'}</p>
      ${submit((outgoing ? 'Withdraw' : 'Deposit') + ' test credits', 'swap')}</form>`
        : tip(
            outgoing
              ? 'The shop balance is empty.'
              : 'No test SOL in this wallet. Withdraw shop credits first.',
            'bank',
          )
    }
    ${tip('No real-world value. This transfer stays on the local Solana network.', 'secure')}`,
    { back },
  );
}
export function walletResult(room, id, back) {
  return panel(
    'Transfer complete',
    `${tip('Your local balances have changed.', 'success')}
    ${pair([line('Shop balance', money(room.player.balance)), line('Guest wallet', sol(room.player.wallet))])}
    ${full('bank', 'Move more credits', 'swap', 'outline')}
    ${menu(menuItem('receipt', 'receipt', 'Transfer receipt', 'Verify your transaction.', attr('receipt', id)))}
    ${full('close', 'Done', 'check')}`,
    { back },
  );
}

export function historyPanel(room, scope, back) {
  const mine = scope === 'mine';
  const active = (value) => attr('scope', value) + ` aria-pressed="${value === scope}"`;
  const list = room.state.history.filter(
    (ev) =>
      !mine ||
      ev.actor === room.actor ||
      ev.sale?.seller === room.actor ||
      ev.sale?.helper === room.actor,
  );
  function item(ev) {
    const verb =
      ev.sale?.seller === room.actor
        ? 'Sold a record'
        : ev.sale?.helper === room.actor && ev.actor !== room.actor
          ? 'Assisted a sale'
          : actionName(ev.action);
    const who = ev.actor === room.actor ? 'You' : 'Guest ' + clip(ev.actor, 3);
    const amount = ev.sale ? ` · ${credits(ev.sale.price)} cr` : '';
    const text = ev.title ? esc(ev.title) + '　·　' : '';
    const desc = `${who} · ${excerpt(ev.ts)}`;
    const symbol = ev.sale
      ? 'bag'
      : ev.action.startsWith('press')
        ? 'record'
        : ['withdraw', 'deposit'].includes(ev.action)
          ? 'swap'
          : 'receipt';
    return menuItem('receipt', symbol, text + esc(verb) + amount, desc, attr('receipt', ev.id));
  }
  return panel(
    'Activity',
    `<div class="segmented" aria-label="Activity filter" role="group">
    ${action('history-tab', 'Everyone', '', active('all'))}${action('history-tab', 'My activity', '', active('mine'))}
    </div>
    ${
      list.length
        ? `<p class="hint">Select a recent action to inspect the signed receipt.</p>${menu(...list.map(item))}`
        : `<div class="empty-history">${icon('receipt', 40)}<h3>No activity yet</h3><p class="hint">The latest purchases, transfers and recordings will appear here.</p></div>${full('store', 'Browse records', 'crate', 'outline')}`
    }`,
    { back, width: 'large', classes: 'history' },
  );
}

export const preferenceKey = 'bta-preferences-v1';
export function getSettings() {
  let prefs = {};
  try {
    prefs = JSON.parse(localStorage.getItem(preferenceKey)) || {};
  } catch {}
  return {
    silent: prefs.silent === true,
    reduce: prefs.reduce === true,
    volume:
      Number.isInteger(prefs.volume) && prefs.volume >= 0 && prefs.volume <= 100 ? prefs.volume : 80,
    captions: prefs.captions !== false,
  };
}
export function saveSettings(prefs) {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(prefs));
  } catch {}
  document.documentElement.classList.toggle('reduce-motion', prefs.reduce);
}
export function settingsPanel(room, prefs, back) {
  const toggle = (field, label, hint) => `<label class="toggle">
    <span><b>${label}</b><small>${hint}</small></span>
    <input type="checkbox" role="switch" aria-label="${label}" data-pref="${field}"${checked(prefs[field])}>
    </label>`;
  return panel(
    'Play settings',
    `
    <div class="prefs">
      ${toggle('silent', 'Mute all sound', 'You can also play using visual cues.')}
      <label class="field">
        <span class="row-between"><span>Volume</span><span data-volume>${prefs.volume}%</span></span>
        <input type="range" min="0" max="100" step="1" aria-label="Playback volume" value="${prefs.volume}" data-pref="volume">
      </label>
      ${toggle('reduce', 'Reduce motion', 'Turn off decorative movement and hit effects.')}
      ${toggle('captions', 'Timing hints', 'Show “Early” and “Late” while playing.')}
    </div>
    <div class="plate">
      <div class="row-between">
        <span>Store round trip</span>
        <b data-ping>${room.latency == null ? '—' : Math.round(room.latency) + ' ms'}</b>
      </div>
      <p class="hint">We measure your connection at the start of each play. Wired headphones keep the sound closer to the beat.</p>
    </div>
    ${diagnosticPanel()}
    ${rowButtons(one('sync', 'Check again', 'pulse', 'outline'), one('close', 'Done', 'check', 'primary'))}`,
    { back },
  );
}
