import { LENGTH, price, pointsOf, credits } from '../shared/rules.js';
import {
  action,
  esc,
  excerpt,
  icon,
  isActive,
  magicIcon,
  nameFor,
  ownerOf,
  quote,
  skin,
  sleeve,
} from './ui.js';
import { attr, dataID, panel, shareLink, otherGuest } from './pieces.js';

const cr = (n) => credits(n) + ' cr';
const guest = (room, key) => esc(nameFor(room.state, key, room.actor));
const during = (record, now) =>
  now < record.run.startsAt
    ? 'Count-in'
    : now < record.run.startsAt + LENGTH
      ? 'Playing'
      : 'Choosing';
export function currentOffer(r) {
  return r.ask ? price(r.ask, r.minimum, r.assist.points, r.run.points).total : null;
}
export function marketFacts(room) {
  const now = room.now();
  const { records, history } = room.state;
  const listings = records.filter((r) => r.ask && !r.external);
  const rounds = room.linked
    ? records
        .filter((r) => isActive(r, now) && !r.external && r.run.player)
        .sort((a, b) => b.run.startsAt - a.run.startsAt)
    : [];
  const ready = room.linked
    ? listings.filter((r) => !isActive(r, now) && r.assist.points && ownerOf(r) !== room.actor)
    : [];
  const recent = history
    .filter((ev) => ev.kind === 'pass' || (ev.action === 'buy' && ev.sale))
    .slice(0, 6);
  const open = room.linked
    ? listings.filter((r) => !isActive(r, now) && ownerOf(r) !== room.actor)
    : [];
  return { rounds, ready, recent, listings: listings.length, open, now };
}

function readout(r) {
  const amount = currentOffer(r);
  return amount === null ? r.run.points + '/64' : cr(amount);
}
function headline(room, facts) {
  if (!room.linked) return '<span class="floor-caption">Reconnecting…</span>';
  const { rounds, ready, recent, listings } = facts;
  const live = rounds[0],
    last = recent[0];
  const glimpse = live
    ? `<span class="floor-artist">${esc(live.title)}</span><span>${live.ask ? 'Offer' : 'Score'} <b data-offer="${live.serial}">${readout(live)}</b></span>`
    : last
      ? `<span class="floor-artist">${esc(last.title)}</span><span>${last.sale ? 'Sold for ' + cr(last.sale.price) : 'Passed · ' + cr(last.from) + ' → ' + cr(last.to)}</span>`
      : `<span>${listings} listed</span>`;
  return `<span class="floor-caption${live ? ' has-round' : ''}">${live ? rounds.length + ' live' : ready.length ? ready.length + ' open duet' + (ready.length === 1 ? '' : 's') : '0 live'}</span>
    <span class="floor-glimpse">${glimpse}</span>`;
}

export function marketStrip(room, featured) {
  const facts = marketFacts(room);
  const mode = room.state.roomMode;
  const roomLink = mode
    ? icon('bolt', 15) + (mode === 'local-rpc' ? 'ER rehearsal' : 'Live Devnet')
    : `${magicIcon(17)}Devnet proof<span> · ${__DEVNET_REPORT__.timings.median.toFixed(2)} ms median confirmation</span>`;
  return `<div class="market-strip wrap">
    ${action('market-floor', icon('pulse', 19) + '<b>Market floor</b><span class="floor-status">' + headline(room, facts) + '</span>' + icon('right', 16), 'floor-toggle')}
    <a href="/live.html" class="stage-link" title="${mode ? 'Open the MagicBlock room' : 'MagicBlock Asia · Recorded operator confirmations on devnet'}">${roomLink}</a>
    ${featured ? action('record-story', icon('time', 16) + 'Record story', 'story-toggle', dataID(featured) + ' title="Record story · ' + esc(featured.title) + '"') : ''}
    </div>`;
}

function meter(r) {
  return `<span class="tap-meter" data-meter="${r.serial}" aria-hidden="true">${r.run.notes
    .map((n, i) => {
      const grade = pointsOf(n);
      return (
        '<i class="' +
        (grade === 2 ? 'perfect' : grade ? 'good' : (r.run.attempted >>> i) & 1 ? 'miss' : '') +
        '"></i>'
      );
    })
    .join('')}</span>`;
}

function liveRow(room, r, now) {
  const mine = r.run.player === room.actor;
  const attrs = dataID(r) + attr('revision', r.revision);
  const cta = action(
    'floor-watch',
    icon(mine ? 'play' : 'waveform', 16) + (mine ? 'Resume' : 'Watch'),
    'life-play',
    attrs,
  );
  return `<article class="on-air" style="${skin(r.artwork)}">
    <div class="on-air-top">${sleeve(r, room.state.operator, { small: true })}
      <div><small>${guest(room, r.run.player)} · <span data-phase="${r.serial}">${during(r, now)}</span></small>
        <h3>${esc(r.title)}</h3></div>
      ${cta}
    </div>
    ${meter(r)}
    <div class="air-digits"><span><b data-signed="${r.serial}">${r.tapCount}</b> signed / 32</span>
      ${r.ask ? '<span>Public <b>' + cr(quote(r).publicPrice) + '</b></span>' : ''}
      <span>${r.ask ? 'Offer' : 'Score'} <b data-offer="${r.serial}">${readout(r)}</b></span></div>
  </article>`;
}
function passRow(room, r) {
  const mine = r.assist.player === room.actor;
  return `<div class="pass-row">
    <div><strong>${esc(r.title)}</strong><small>${mine ? 'Your pass' : guest(room, r.assist.player)} · ${r.assist.points}/64</small></div>
    <div><del>${cr(r.ask)}</del><b>${cr(quote(r).publicPrice)}</b></div>
    ${action('floor-play', icon('play', 15) + (mine ? 'Play again' : 'Take turn'), 'life-play', dataID(r) + attr('revision', r.revision))}
  </div>${mine ? otherGuest(room, r.serial, 'Finish in Guest ' + (room.guest.slot === 2 ? 1 : 2) + ' tab') : ''}`;
}
function eventRow(room, ev) {
  const copy = ev.sale
    ? 'Bought for ' + cr(ev.sale.price)
    : 'Passed · ' + cr(ev.from) + ' → ' + cr(ev.to);
  return action(
    'record-story',
    `<span class="life-icon">${icon(ev.sale ? 'bag' : 'waveform', 18)}</span>
    <span><b>${esc(ev.title)}</b><small>${guest(room, ev.actor)}</small></span>
    <span class="sale-price">${copy}<small>${excerpt(ev.ts)}</small></span>
    ${icon('right', 15)}`,
    'floor-change',
    dataID(ev.serial),
  );
}
function invitation(room, facts, selected, observer) {
  const r = facts.open.find((r) => r.serial === selected) ?? facts.open[0];
  if (!r) return '<p class="hint">No open listings. Browse the crate or play in the free arcade.</p>';
  const other = room.guest.slot === 2 ? 1 : 2;
  const popup = shareLink(r.serial, other) + '#market-floor';
  return `<div class="floor-invite">
    <div class="on-air-top">${sleeve(r, room.state.operator, { small: true })}
      <div><small>Start at ${cr(quote(r).publicPrice)} · 16 sec</small><h3>${esc(r.title)}</h3></div>
      ${action('floor-start', icon('play', 15) + 'Play', 'life-play', dataID(r) + attr('revision', r.revision))}
    </div>
    ${
      observer
        ? '<p class="hint">Waiting for a round. Start playing in the first tab to see signed taps here.</p>'
        : `<p class="hint">Try a duet on one device. Open a second tab, then play here. Pass your discount and finish the duet in the other tab.</p>
      <a href="${esc(popup)}" class="life-link" target="_blank" rel="noopener">Watch in Guest ${other} tab ${icon('diagonal', 16)}</a>`
    }
  </div>`;
}
function content(room, facts, selected, observer) {
  const { rounds, ready, recent, now, listings } = facts;
  const count = new Set(rounds.map((r) => r.run.player)).size;
  return `<div class="floor-summary"><b>${room.linked ? count + ' player' + (count === 1 ? '' : 's') + ' live' : 'Reconnecting…'}</b>
    <span>${listings} listed · ${room.state.trades} sold</span></div>
    ${
      !room.linked
        ? '<p class="hint">Live prices and turns are paused. Showing the last confirmed shop activity.</p>'
        : rounds.length
          ? rounds.map((r) => liveRow(room, r, now)).join('') +
            '<p class="hint">Follow signed taps as the player’s offer changes. The public price only drops if they pass. Watch to take the next open turn.</p>'
          : ready.length
            ? ''
            : invitation(room, facts, selected, observer)
    }
    ${ready.length ? '<h3>Open passes</h3>' + ready.map((r) => passRow(room, r)).join('') : ''}
    ${recent.length ? '<h3>Recent sales & passes</h3>' + recent.map((ev) => eventRow(room, ev)).join('') : ''}
    ${!rounds.length && !facts.open.length && room.linked ? action('close', 'Back to the crate', 'btn outline full') : ''}
    <p class="hint">This shop uses ${room.state.cluster === 'local' ? 'local MagicSVM' : 'a local MagicBlock rollup'} and test credits. Practice rounds stay private.</p>
    ${action('devnet-replay', icon('secure', 16) + 'Verify a recorded sale on devnet', 'life-link devnet-shortcut')}
    `;
}

export class MarketFloor {
  constructor(options) {
    Object.assign(this, options);
    this.last = new Map();
  }
  open(selected, observer = false) {
    this.selected = selected;
    this.observer = observer;
    this.sheet.show(
      (back) =>
        panel(
          'Market floor',
          `<section class="floor-data" aria-label="Current market">${content(this.room, marketFacts(this.room), selected, observer)}</section>`,
          { back, classes: 'market-panel', eyebrow: 'Beat the Ask / Local shop' },
        ),
      { push: true },
    );
  }
  play(button, watch) {
    const { room, game } = this;
    if (!room.linked) throw Error('The shop is reconnecting. Wait for the live price.');
    const r = room.record(Number(button.dataset.serial));
    if (
      !r ||
      r.revision !== Number(button.dataset.revision) ||
      isActive(r, room.now()) !== watch ||
      (!watch && (!r.ask || (button.dataset.do === 'floor-play' && !r.assist.points)))
    ) {
      this.sync();
      throw Error('The turn has changed. Check the latest offer.');
    }
    game.open(r.serial, watch ? 'watch' : 'start');
  }
  flash(node) {
    if (!node || this.prefs.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    node.animate?.(
      [{ color: '#edffce', textShadow: '0 0 12px #7ee7b9aa', transform: 'translateY(-3px)' }, {}],
      { duration: 420, easing: 'ease-out' },
    );
  }
  tap(r) {
    if (!r || !this.room.linked || this.game.active) return;
    const id = r.serial;
    const count = document.querySelector('[data-signed="' + id + '"]');
    if (count) count.textContent = String(r.tapCount);
    const bars = document.querySelector('[data-meter="' + id + '"]');
    if (bars) bars.outerHTML = meter(r);
    for (const el of document.querySelectorAll('[data-offer="' + id + '"]')) {
      const text = readout(r);
      if (el.textContent !== text) {
        el.textContent = text;
        this.flash(el);
      }
    }
  }
  tick(now) {
    if (this.game.active || !this.sheet.open) return;
    for (const node of this.sheet.el.querySelectorAll('[data-phase]')) {
      const r = this.room.record(Number(node.dataset.phase));
      if (!r || !isActive(r, now)) return this.sync();
      const phase = during(r, now);
      if (node.textContent !== phase) node.textContent = phase;
    }
  }
  sync() {
    const { room, sheet } = this;
    if (!room.state || this.game.active) return;
    const facts = marketFacts(room);
    const status = document.querySelector('.floor-status');
    if (status) status.innerHTML = headline(room, facts);
    const box = sheet.$('.floor-data');
    if (box) {
      const focused = box.contains(document.activeElement) ? document.activeElement : null;
      const scroll = sheet.el.scrollTop;
      box.innerHTML = content(room, facts, this.selected, this.observer);
      if (focused) {
        const { do: cmd, serial } = focused.dataset;
        const same =
          focused.tagName === 'A'
            ? [...box.querySelectorAll('a')].find((el) => el.href === focused.href)
            : [...box.querySelectorAll('[data-do]')].find(
                (el) => el.dataset.do === cmd && el.dataset.serial === serial,
              );
        (same ?? sheet.$('#dialog-title')).focus({ preventScroll: true });
      }
      sheet.el.scrollTop = scroll;
    }
    const previous = this.last;
    this.last = new Map();
    for (const r of room.state.records) {
      if (!r.ask) continue;
      const current = quote(r).publicPrice;
      this.last.set(r.mint, current);
      if (previous.get(r.mint) > current) {
        this.flash(document.querySelector('.hero[data-id="' + r.serial + '"] .asking strong'));
        this.flash(document.querySelector('.floor-glimpse'));
        this.flash(sheet.$('.pass-row:has([data-serial="' + r.serial + '"]) b'));
      }
    }
  }
}
