import { sessionStrip } from './session.js';
import { marketStrip } from './floor.js';
import { arrangement, soundStyle } from '../audio/catalog.js';
import { ASSETS, credits } from '../shared/rules.js';
import {
  songButton,
  esc,
  pad,
  marketIcon,
  magicIcon,
  quote,
  ownerOf,
  isActive,
  skin,
  wordmark,
  icon,
  action,
  tool,
  avatar,
  portrait,
  sleeve,
  vinyl,
  money,
  coin,
  balanceOf,
  dollars,
} from './ui.js';
import { KEYSKIN, shape, trace, tracePath } from './market.js';

export function header(room, tab, silent) {
  const { guest } = room;
  const active = (key) => (key === tab ? 'aria-current="page"' : '');
  const amount = balanceOf(room);
  const long = credits(amount).length > 5;
  return `<div class="wrap masthead">
    ${action('store', wordmark, 'brand', 'aria-label="Beat the Ask home"')}
    <nav class="nav" aria-label="Main navigation">
      ${action('store', icon('record') + 'Store', 'tab', active('store'))}
      ${action('collection', icon('shelf') + 'My records', 'tab', active('collection'))}
      ${action('press', icon('plus') + 'Press vinyl', 'tab new-record', active('press'))}
    </nav>
    <div class="account-group">
      ${tool('how', 'help', 'How to play', 'bare', 21)}
      ${tool('sound', silent ? 'muted' : 'volume', silent ? 'Turn sound on' : 'Mute sound', 'bare audio-toggle', 21)}
      ${action('profile', `<span class="balance-chip">${coin}<span data-balance>${money(amount)}</span>${icon('down', 14)}</span>${avatar(guest.slot, 38)}`, 'profile-btn' + (long ? ' long-balance' : ''), 'aria-label="Guest ' + guest.slot + ' and wallet, ' + credits(amount) + ' test credits"')}
    </div>
  </div>`;
}

function detailsTag(rec, room, queue) {
  const index = queue.findIndex((r) => r.serial === rec.serial);
  const track =
    index < 0
      ? 'BTA ' + pad(rec.serial)
      : 'Track ' + pad(index + 1, 2) + ' / ' + pad(queue.length, 2);
  const tag = rec.external
    ? 'In wallet'
    : ownerOf(rec) === room.actor
      ? 'Yours'
      : rec.owner !== room.state.operator
        ? 'Resale'
        : '';
  return `<div class="edition">
    <span class="lane-mark" aria-hidden="true">${KEYSKIN.map((_, i) => shape(i, 14)).join('')}</span>
    <span class="deck-id">${track}</span>
    ${!room.offline && !tag && rec.ask && arrangement(rec)?.album ? '<span class="round-duration">16s round</span>' : ''}
    ${tag ? `<span class="dealer">${tag}</span>` : ''}
    ${
      room.offline && rec.serial === 1
        ? action(
            'sample-duet',
            icon('headphones', 16) + 'Finish a duet' + icon('right', 13),
            'deck-proof',
            'title="Add your part to the recorded first take"',
          )
        : ''
    }
  </div>`;
}

export function priceBlock(rec, actor) {
  const { publicPrice } = quote(rec);
  const cut = rec.ask - publicPrice;
  const label = cut ? (rec.assist.player === actor ? 'Your assist' : 'Assisted') : 'Start price';
  return `<div class="pricing">
      ${coin}
      <div class="asking">
        <span class="price-heading">${label}${cut ? ` <del>${credits(rec.ask)}</del>` : ''}</span>
        <strong>${money(publicPrice)}</strong>
      </div>
      <span class="discount-arrow" aria-hidden="true">${icon('right', 19).repeat(3)}</span>
      <div class="floor">
        <span class="price-heading">Best price</span>
        <strong>${money(rec.minimum)}</strong>
      </div>
    </div>`;
}

function heroControls(rec, room, now, showNext = true) {
  const own = ownerOf(rec) === room.actor;
  const held = isActive(rec, now);
  const self = held && rec.run.player === room.actor;
  const personal = own && !rec.ask;
  const link = `data-serial="${rec.serial}"`;
  const row = (key, name, title, cls = '', extra = '') =>
    action(key, (name ? icon(name) : '') + title, 'btn ' + cls, link + ' ' + extra);
  let controls;
  if (self) {
    controls =
      row('return', 'play', 'Resume session', 'primary wide') +
      row('cancel', null, 'Release', 'outline');
  } else if (held) {
    controls = `${row('watch', 'waveform', 'Watch live', 'primary')}<span class="holder">Reserved <strong data-clock="${rec.run.until}"></strong></span>`;
  } else if (own) {
    controls =
      (personal && !rec.external
        ? row('start', 'play', 'Record Side B', 'primary')
        : row(
            rec.external ? 'depositToken' : 'unlist',
            rec.external ? 'bank' : 'minus',
            rec.external ? 'Return record' : 'Unlist record',
            'primary',
          )) + row('manage', 'settings', 'Manage', 'outline');
  } else if (rec.ask) {
    controls =
      row(
        'start',
        'play',
        'Play for less<kbd aria-hidden="true">' + icon('enter', 16) + '</kbd>',
        'primary play-action',
        'aria-keyshortcuts="Enter"',
      ) + row('buy', 'bag', 'Buy now', 'outline buy-action');
  } else controls = showNext ? row('next', 'right', 'Next record', 'outline') : '';
  const state =
    rec.external && own
      ? 'Return to play or list'
      : !own
        ? 'Off the market'
        : rec.backing.points
          ? 'Side B duet'
          : rec.lead.points
            ? 'Side B recorded'
            : 'Side A only';
  return `${rec.ask ? priceBlock(rec, room.actor) : `<div class="owner-note">${icon('record', 23)}${state}</div>`}
    ${controls ? `<div class="hero-actions">${controls}</div>` : ''}`;
}

// A compact map of all 32 lanes before the full player opens.
function previewPill(rec) {
  const bars = rec.lanes.map((l) => `<i style="height:${5 + l * 4}px"></i>`).join('');
  return action(
    'listen',
    `<span class="preview-mode">${icon('headphones', 18)}<span>Preview</span></span><span class="preview-score" aria-hidden="true">${bars}</span>`,
    'preview-pill',
    `data-serial="${rec.serial}" aria-label="Preview ${esc(rec.title)}"`,
  );
}

// The plinth, disc and pickup share one orthographic camera. The painted
// keys mirror the separate, keyboard-accessible transport underneath.
export function stageArt(rec, operator, scrollable = false) {
  const skip = (back) =>
    scrollable
      ? tool(
          back ? 'previous-record' : 'next-record',
          back ? 'left' : 'right',
          back ? 'Previous record' : 'Next record',
          back ? 'step-back' : 'step-next',
          19,
          'aria-keyshortcuts="' + (back ? 'ArrowLeft' : 'ArrowRight') + '"',
        )
      : '';
  return `<div class="hero-art hero-setting" data-scene="${rec.artwork}">
    ${plinth(rec, operator, scrollable)}
    <div class="deck-pager">
      ${skip(true)}${previewPill(rec)}${skip(false)}
    </div>
  </div>`;
}
export function plinth(rec, operator, scrollable) {
  return `<div class="on-deck">
      <div class="phono">
        ${vinyl(rec, true)}
        <span class="pickup"></span>
        <span class="phono-meter"><i></i><i></i></span>
        <span class="phono-light"></span>
        <button type="button" class="phono-button" data-drive="listen" aria-label="Play or pause on deck" tabindex="-1"></button>
        ${scrollable ? '<button type="button" data-drive="previous-record" aria-label="Previous on deck" tabindex="-1"></button><button type="button" data-drive="next-record" aria-label="Next on deck" tabindex="-1"></button>' : ''}
        <label class="fader" title="Deck volume">
          <input type="range" aria-label="Deck volume" min="0" max="100" step="1" value="80" data-fader>
          <span aria-hidden="true"></span>
        </label>
        <button type="button" data-drive="sound" title="Toggle sound" aria-label="Toggle deck mute" tabindex="-1"></button>
        <span class="phono-time" aria-hidden="true"></span>
      </div>
      <div class="sleeve">${sleeve(rec, operator, { hi: true })}</div>
    </div>`;
}
export function hero(rec, room, queue = [rec], controls = heroControls) {
  const id = rec.serial;
  return `<section class="hero" data-id="${id}" style="${skin(rec.artwork)}" aria-labelledby="record-title">
    <div class="wrap now-on-deck">
      <div class="hero-info">
        ${detailsTag(rec, room, queue)}
        <h1 id="record-title" style="--measure:${Math.max(9.5, rec.title.length)}">${esc(rec.title)}</h1>
        <div class="track-info">
          <span class="market-pair" title="Side A was written by ${ASSETS[rec.asset]} prices">${marketIcon(rec.asset, 20)}${ASSETS[rec.asset]}/USD</span>
          <i></i>${soundStyle(rec)}<i></i>${songButton(rec) || '16 sec'}
          ${tool('info', 'info', room.offline ? 'Record details' : 'Record details and proof', 'ghost', 17, `data-serial="${rec.serial}"`)}
        </div>
        <div id="offer">${controls(rec, room, room.now())}</div>
      </div>
      ${stageArt(rec, room.state.operator, queue.length > 1)}
    </div>
  </section>`;
}

function marketTrace(rec) {
  const path = tracePath(trace(rec.prices, { width: 112, height: 36, margin: 3 }));
  const end = rec.prices.at(-1);
  const direction = end > rec.prices[0] ? 'up' : end < rec.prices[0] ? 'down' : 'flat';
  const title = `32 prices · ${dollars(rec.prices[0], rec.asset)} → ${dollars(end, rec.asset)}`;
  return `<span class="card-plot" title="${esc(title)}">
   <svg viewBox="0 0 112 36" class="trend-${direction}" preserveAspectRatio="none" aria-hidden="true">
     <path d="${path}V36H3Z" fill="currentColor" opacity=".14"/>
     <path d="${path}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
     <circle class="card-cursor" r="5.1" />
   </svg></span>`;
}
export function card(rec, room, { owned = false, chosen = false } = {}) {
  const { publicPrice } = quote(rec);
  const best = room.best?.get(rec.serial);
  const live = isActive(rec, room.now());
  const tag = live
    ? 'Playing'
    : rec.external
      ? 'In wallet'
      : rec.assist.points
        ? 'Assisted'
        : owned && rec.ask
          ? 'Listed'
          : !rec.ask
            ? rec.backing.points
              ? 'Duet'
              : rec.lead.points
                ? 'Side B'
                : 'Side A'
            : null;
  const data = `data-serial="${rec.serial}"`;
  const label = `${owned ? 'Manage' : 'View'} ${esc(rec.title)}, number ${rec.serial}${rec.ask ? ', ' + credits(publicPrice) + ' credits' : ''}`;
  return `<article class="card${chosen ? ' on-deck-now' : ''}" style="${skin(rec.artwork)}" data-card="${rec.serial}">
    <button type="button" class="select-cover" data-do="${owned ? 'manage' : 'select'}" ${data} aria-label="${label}" ${chosen ? 'aria-current="true"' : ''}>
      ${sleeve(rec, room.state.operator, { small: true })}
      <span class="card-bottom">
        <span class="card-title">${esc(rec.title)}</span>
        ${rec.ask ? `<span class="card-price">${coin}${credits(publicPrice)}</span>` : icon(rec.lead.points ? 'waveform' : 'record', 17)}
      </span>
      <span class="card-sub">
        <span class="card-detail" title="${ASSETS[rec.asset]}/USD">${marketIcon(rec.asset, 14)}${ASSETS[rec.asset]}<span>/USD</span></span>
        ${marketTrace(rec)}
      </span>
    </button>
    ${tag ? `<span class="shelf-flag${live ? ' in-session' : ''}">${tag}</span>` : ''}
    ${best ? `<span class="shelf-flag personal-best" role="img" aria-label="Personal best ${best} out of 64">${icon('trophy', 14)}${best} / 64</span>` : ''}
    ${tool('listen', 'play', 'Preview ' + rec.title, 'card-play deck-button', 16, data)}
  </article>`;
}

export function crateRecords(records, filter = 'all') {
  return records.filter((r) => r.ask && (filter === 'all' || ASSETS[r.asset] === filter));
}

function shelfTools(filter, expanded) {
  return `<div class="shelf-tools">
    <div class="filter" role="group" aria-label="Filter by market">
      ${['all', 'SOL', 'ETH', 'BTC']
        .map((asset) =>
          action(
            'filter-market',
            asset === 'all'
              ? 'All'
              : marketIcon(ASSETS.indexOf(asset), 16) + '<span>' + asset + '</span>',
            'filter-choice',
            `data-market="${asset}" title="${asset === 'all' ? 'All markets' : asset + '/USD'}" aria-label="${asset === 'all' ? 'All markets' : asset + ' market'}" aria-pressed="${asset === filter}"`,
          ),
        )
        .join('')}
    </div>
    <div class="pager">
      ${tool('view-crate', expanded ? 'shelf' : 'grid', expanded ? 'Show one row' : 'Show all rows', 'grid-button deck-button', 17, 'aria-pressed="' + expanded + '"')}
      ${tool('scroll-left', 'left', 'Previous records', 'round', 17)}
      ${tool('scroll-right', 'right', 'More records', 'round', 17)}
    </div>
  </div>`;
}

export function catalogShelf(room, featured, queue, filter, expanded) {
  return `<section class="shelf wrap" aria-labelledby="shelf-name">
      <div class="shelf-head">
        <div class="crate-heading">
          <h2 id="shelf-name"><span class="crate-words"><span>Record </span>crate</span></h2>
          ${queue.length > 1 ? action('play-crate', icon('play', 15) + '<span>Play all</span>', 'play-crate deck-button', 'aria-label="Play all records in the crate"') : ''}
        </div>
        ${shelfTools(filter, expanded)}
      </div>
      <div class="rail${expanded ? ' expanded' : ''}" aria-label="${room.offline ? 'Playable records' : 'Records for sale'}" role="group" tabindex="0">
        ${
          queue.length
            ? queue.map((r) => card(r, room, { chosen: r.serial === featured.serial })).join('')
            : `<p class="space-note">No listings for this market. ${filter === 'all' ? action('press', 'Press a record', 'text-action') : action('filter-market', 'Show all markets', 'text-action', 'data-market="all"')}</p>`
        }
      </div>
    </section>`;
}

export function quickPlay(serial = 1, featured = false) {
  return `<nav class="quick-play${featured ? ' instant-only' : ''}" aria-label="Practice and recorded devnet sale">
    <a data-instant href="/arcade.html#play=${serial}" title="Unsigned solo practice">${icon('bolt', 16)}Practice solo</a>
    <a class="duet-start" href="/arcade.html#duet" aria-label="Practice duet · Play 16s duet" title="Add your piano to Afterglow’s recorded guitar. No credits needed.">${icon('headphones', 16)}Play 16s duet</a>
    ${action(
      'devnet-replay',
      marketIcon(2, 15) + 'Verify on Solana',
      'quick-proof',
      'aria-haspopup="dialog" aria-label="Verify on Solana · Devnet replay of the signed Afterglow sale" title="Afterglow · Recorded devnet sale and Explorer links"',
    )}
  </nav>`;
}

export function storeView(room, selected, filter = 'all', expanded = false) {
  const records = room.state.records;
  const featured = room.record(selected) ?? records.find((r) => r.ask) ?? records[0];
  const queue = crateRecords(records, filter);
  const canPlay = records.some((r) => r.ask && ownerOf(r) !== room.actor && !isActive(r, room.now()));
  const serial =
    featured?.artist === room.state.operator && featured.serial <= 8 ? featured.serial : 1;
  const needsPractice = !canPlay && !featured?.ask && ownerOf(featured ?? {}) !== room.actor;
  const routes = quickPlay(serial, needsPractice);
  const controls = (r, room, now) => heroControls(r, room, now, canPlay) + routes;
  return `<div class="store">
    ${featured ? hero(featured, room, queue, controls) : ''}
    ${marketStrip(room, featured)}
    ${sessionStrip()}
    ${
      !canPlay
        ? `<section class="wrap empty-listings">
      <h2>${records.some((r) => r.ask) ? 'No open listings right now' : 'The shop is sold out'}</h2>
      <p>All eight records are always available for free practice in the arcade.</p>
      ${!featured ? routes : ''}
      <a class="btn outline" href="/arcade.html">${icon('crate', 18)}Browse the arcade</a>
    </section>`
        : ''
    }
    ${featured && records.some((r) => r.ask) ? catalogShelf(room, featured, queue, filter, expanded) : ''}
    <section class="demo-strip wrap" aria-labelledby="duet-heading">
      <div class="demo-guests" aria-hidden="true">
        ${portrait(1)}${portrait(2)}
        <div class="versus">VS</div>
        ${icon('sparkle', 24)}${icon('sparkle', 18)}
      </div>
      <div class="demo-caption">
        <span>${icon('trophy', 15)} Afterglow · 16 sec</span>
        <h2 id="duet-heading">Can you beat <strong>86 cr?</strong></h2>
        ${document.documentElement.hasAttribute('data-demo') ? '<a class="demo-link" href="/demo/">Explore the sale</a>' : ''}
      </div>
      <div class="duet-links">
        ${action('race-example', icon('bolt', 18) + 'Play challenge', 'btn primary')}
        ${action('example', icon('headphones', 18) + 'Hear the duet', 'btn outline')}
      </div>
    </section>
  </div>`;
}

export function marketStatus(state) {
  return state.feed.status === 'live' ? '<span class="fresh"></span>Live prices' : 'Archived prices';
}
export function footer(room) {
  return `<div class="wrap footer-content">
    ${action('proof', `${marketIcon(2, 17)}<span>Solana</span><i></i>${magicIcon(20)}<span>MagicBlock</span><b>Local</b>`, 'footer-proof')}
    <div class="footer-links">
      <span class="footer-feed">${marketStatus(room.state)}</span>
      ${action('history', 'Activity', 'text-action')}
      ${action('settings', icon('settings', 16) + 'Settings', 'text-action')}
    </div>
  </div>`;
}
