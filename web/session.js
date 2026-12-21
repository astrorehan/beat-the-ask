import { credits } from '../shared/rules.js';
import { action, esc, icon, isActive, marketIcon, nameFor, quote } from './ui.js';
import { attr, dataID, panel, recordBar, full, timeLeft } from './pieces.js';
import { trace, tracePath, precise } from './market.js';

export function sessionStrip() {
  return `<section class="session-strip wrap" aria-label="SOL market session" hidden>
 <div class="session-band">
 <div class="session-identity">${marketIcon(2, 24)}<div><h2>SOL / USD <span data-session-state></span></h2><span data-session-info></span></div></div>
 <svg viewBox="0 0 164 38" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
 <span data-session-price></span>
 ${action('session-board', 'Offers', 'life-link')}
 ${action('play-session', 'Play this market', 'life-play')}
 </div></section>`;
}
const latest = (room) => room.state.records.findLast((r) => r.session);
const active = (room) => {
  const r = latest(room);
  return r?.session.until > room.now() ? r : null;
};
function command(room, r) {
  if (!r) return 'Press & play';
  if (r.trades || !r.ask) return 'View record';
  if (isActive(r, room.now())) return r.run.player === room.actor ? 'Resume' : 'Watch';
  return 'Play · ' + credits(quote(r).publicPrice) + ' cr';
}
const cr = (n) => credits(n) + ' cr';
export function syncSession(room) {
  const root = document.querySelector('.session-strip');
  if (!root || !room.state) return;
  const { feed, cluster } = room.state;
  const prev = latest(room);
  const r = active(room);
  root.hidden = cluster !== 'local' || (!prev && feed.status === 'offline');
  if (root.hidden) return;
  const ready = room.linked && feed.ready;
  const prices = r?.prices ?? feed.stamps.map((s) => s.rates[2]);
  const label = (selector, value) => {
    const node = root.querySelector(selector);
    if (node.textContent !== value) node.textContent = value;
    return node;
  };
  const current = r?.session;
  const now = room.now();
  const state = current
    ? 'Captured · ' + timeLeft(current.until, now) + ' left'
    : ready
      ? 'Live'
      : feed.status === 'live'
        ? 'Sampling'
        : 'Paused';
  label('[data-session-state]', state);
  const info = current
    ? `${r.title} · ${Math.max(0, Math.floor((now - current.captured) / 1000))}s ago · ${current.leaders.length ? 'Best ' + cr(current.leaders[0].offer) : 'No offers yet'}`
    : ready
      ? '32 Pyth prices · One shared pressing for 3 min'
      : feed.status === 'live'
        ? 'Collecting ' + feed.count + '/32 prices · MagicBlock Asia'
        : 'Waiting for live prices · Try the duet above';
  label('[data-session-info]', info);
  label('[data-session-price]', prices.length ? precise(prices.at(-1)) : '');
  const path = root.querySelector('path');
  const d = prices.length > 1 ? tracePath(trace(prices, { width: 164, height: 38, margin: 3 })) : '';
  if (path.getAttribute('d') !== d) path.setAttribute('d', d);
  root.querySelector('[data-do=session-board]').hidden = !prev;
  const btn = label('[data-do=play-session]', command(room, r));
  btn.disabled = !room.linked || (!r && !ready) || btn.hasAttribute('aria-busy');
  btn.dataset.serial = r?.serial ?? '';
  btn.dataset.after = prev?.mint ?? '';
}
export function board(room, sheet, serial) {
  const r = serial ? room.record(serial) : latest(room);
  if (!r?.session) throw Error('This session is unavailable.');
  const { leaders, rounds, captured, until } = r.session;
  sheet.show(
    (back) =>
      panel(
        'Session offers',
        `${recordBar(room, r)}
 <p>32 SOL/USD quotes from Pyth via MagicBlock Asia. Recorded at ${new Date(captured).toISOString().slice(11, 19)} UTC. ${until > room.now() ? 'New turns count for ' + timeLeft(until, room.now()) + '.' : 'This session has ended.'}</p>
 <div class="menu">${leaders.map(({ actor, offer, points, receipt }, i) => action('receipt', `<b>${i + 1}. ${esc(nameFor(room.state, actor, room.actor))}</b><span>${points}/64</span><b>${cr(offer)}</b>${icon('right', 14)}`, 'session-row', attr('receipt', receipt))).join('')}</div>
 <p class="hint">${rounds} completed turn${rounds === 1 ? '' : 's'} · Lowest offer per guest, including any passed discount. Select a row for the receipt. Only a purchase secures the record.</p>
 ${full('session-board', 'Refresh offers', 'retry', 'outline', dataID(r) + ' data-refresh')}
 ${full('record-story', 'Record story', 'time', 'outline', dataID(r))}`,
        { back, art: r.artwork, eyebrow: 'Instant play / Local credits' },
      ),
    { push: !sheet.$('[data-do=session-board][data-refresh]') },
  );
}
export async function playSession(room, button, game, go) {
  const serial = Number(button.dataset.serial);
  button.setAttribute('aria-busy', 'true');
  button.disabled = true;
  try {
    const r = serial ? room.record(serial) : await room.session(button.dataset.after || null);
    if (!r || r.session.until <= room.now()) throw Error('Session changed. Check the current offer.');
    if (
      game.active ||
      !document.querySelector('.session-strip') ||
      document.querySelector('#modal[open]')
    )
      return;
    go('store', r.serial);
    if (!r.trades && r.ask) game.open(r.serial, isActive(r, room.now()) ? 'watch' : 'start');
  } finally {
    button.removeAttribute('aria-busy');
    syncSession(room);
  }
}
