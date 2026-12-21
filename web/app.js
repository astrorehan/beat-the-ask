import { syncSession, playSession, board as sessionBoard } from './session.js';
import { HistoryPlayer } from './value.js';
import { MarketFloor } from './floor.js';
import { Catalog } from './crate.js';
import { bindPriceNotes } from './market.js';
import { reflectFader, adjustFader } from './turntable.js';
import { toggleScreen } from './fullscreen.js';
import { Room } from './room.js';
import { action, esc, icon, isActive, ownerOf, tool } from './ui.js';
import { timeLeft } from './pieces.js';
import { header, footer, storeView, marketStatus, quickPlay } from './store.js';
import { collectionView, myRecords } from './collection.js';
import { getSettings, saveSettings } from './guest.js';
import { Dialogs } from './dialogs.js';
import { ShopActions } from './shop-actions.js';
import { Inspector } from './proof.js';
import { Press } from './press.js';
import { Deck } from '../audio/playback.js';
import { soundData } from '../audio/score.js';
import { openAlbum } from './album.js';
import { purchasedDuet } from './edition.js';
import { Listener } from './player.js';
import { Game } from './game.js';
import { Exporter } from './export.js';
import { RecordDrop } from './import.js';
import { LivingRecord } from './living.js';
import {
  contributionNotice,
  contributions,
  dismissContribution,
  hearSale,
  refreshPass,
} from './contributions.js';

const $ = (query, container = document) => container.querySelector(query);
const $$ = (query, container = document) => container.querySelectorAll(query);
const params = new URLSearchParams(location.search);
const room = new Room();
const sheet = new Dialogs();
bindPriceNotes(sheet.el);
const prefs = getSettings();
saveSettings(prefs);
const slot = params.get('guest') === '2' ? 2 : 1;
let selected = Number(params.get('record')) || null;
let tab = ['collection', 'press'].includes(params.get('page')) ? params.get('page') : 'store';
const main = $('#main'),
  top = $('#top'),
  bottom = $('#footer');
let expiredAt = 0,
  warmTimer;
const deck = new Deck(prefs);
const listener = new Listener({ room, sheet, deck, fail, el: $('#player') });
const exporter = new Exporter({ room, sheet, deck });
listener.unmute = () => {
  if (!deck.volume) sheet.message('Preview muted. Turn sound on to listen.');
};
const historyPlayer = new HistoryPlayer({ deck, room, sheet, listener });
sheet.onClose = () => historyPlayer.stop();
sheet.onRender = () => {
  historyPlayer.stop();
  listener.reflect();
  refreshPass(room, sheet);
};
const inspector = new Inspector({
  room,
  sheet,
  demoNote: (record, index, lane) => {
    if (listener.playing) listener.pause();
    deck.note(record, index, lane);
  },
});
const shop = new ShopActions({
  room,
  sheet,
  prefs,
  settingsChanged: () => applySettings(),
  switched: () => {
    saveAddress();
    render();
  },
  settled: (record, kind) => {
    if (tab === 'store' || kind === 'press') go('store', record.serial, { close: false });
  },
});
const press = new Press({ room, sheet, shop, main, listener });
listener.followDraft = (record, index) => press.follow(record, index);
const game = new Game({
  room,
  sheet,
  shop,
  deck,
  listener,
  prefs,
  fail,
  stage: $('#stage'),
  store: $('#shop'),
  rerender: render,
});
const marketFloor = new MarketFloor({ room, sheet, game, prefs });
const recordDrop = new RecordDrop({ game, listener, sheet });

function muteAlbum() {
  prefs.silent = !!deck.volume;
  if (!prefs.volume) prefs.volume = 80;
  applySettings();
}
const living = new LivingRecord({
  room,
  sheet,
  deck,
  listener,
  mute: muteAlbum,
  busy: () => game.active || recordDrop.dialog.open || !!document.querySelector('.album-sheet[open]'),
});
const catalog = new Catalog({
  main,
  room,
  prefs,
  refresh: render,
  enabled: () =>
    tab === 'store' && !sheet.locked && !game.active && !document.querySelector('dialog[open]'),
  choose(serial) {
    selected = serial;
    saveAddress();
    render();
  },
});
listener.canSkip = () => {
  if (!listener.record?.serial) return false;
  if (tab === 'store') return catalog.records.length > 1;
  if (tab !== 'collection') return false;
  const owned = myRecords(room);
  return owned.length > 1 && owned.some((r) => r.serial === listener.record.serial);
};
listener.followMix = (previous, r, manual) => {
  if (
    tab !== 'store' ||
    sheet.open ||
    game.active ||
    !catalog.records.some((item) => item.serial === r.serial)
  )
    return;
  // Leave an inspected listing alone while a playlist continues. A
  // transition never changes a purchase dialog or an active input.
  if (
    !manual &&
    (catalog.current !== previous ||
      main.querySelector('.hero-actions :is(:focus,:hover),button:active'))
  )
    return;
  catalog.select(r.serial, null, false);
};
function saveAddress() {
  const url = new URL(location.origin + location.pathname);
  if (tab === 'store' && selected) url.searchParams.set('record', selected);
  if (tab !== 'store') url.searchParams.set('page', tab);
  if (room.guest?.slot === 2) url.searchParams.set('guest', '2');
  history.replaceState({}, '', url);
}

function applySettings() {
  saveSettings(prefs);
  deck.configure();
  game.soundChanged();
  reflectFader(catalog.art, prefs);
  for (const button of $$('[data-do="sound"]')) {
    const title = prefs.silent ? 'Turn sound on' : 'Mute sound';
    button.title = title;
    button.setAttribute('aria-label', title);
    button.innerHTML = icon(prefs.silent ? 'muted' : 'volume', 22);
  }
}

function updateClocks() {
  const now = room.now();
  marketFloor.tick(now);
  if (tab === 'store' && !game.active) syncSession(room);
  if (expiredAt && expiredAt <= now) {
    expiredAt = 0;
    render();
  }
  for (const el of $$('[data-clock]')) el.textContent = timeLeft(Number(el.dataset.clock), now);
}
function updateFooter() {
  const node = $('.footer-feed');
  if (!node || !room.state) return;
  const html = room.linked ? marketStatus(room.state) : 'Reconnecting…';
  if (node.innerHTML !== html) node.innerHTML = html;
}

let readyToRender = false;
// A live shop update replaces the shelf, but the player itself is docked
// again. Keep a keyboard user on the same control, including the seek bar.
function restoreShopFocus(el) {
  if (!el || document.activeElement !== document.body) return;
  if (listener.el.contains(el)) return el.focus({ preventScroll: true });
  if (el.matches('[data-fader]')) return $('[data-fader]')?.focus({ preventScroll: true });
  const { do: command, serial, market } = el.dataset;
  if (!command || el.isConnected) return;
  const place = ['.card', '.hero-art', '.hero-actions', '.nav', '.filter'].find((s) => el.closest(s));
  const record = serial ? '[data-serial="' + CSS.escape(serial) + '"]' : '';
  const asset = market ? '[data-market="' + CSS.escape(market) + '"]' : '';
  const scope = place ? place + ' ' : '';
  $(scope + `[data-do="${CSS.escape(command)}"]` + record + asset)?.focus({ preventScroll: true });
}
function render() {
  if (!readyToRender || !room.state || !room.guest || game.active) return;
  const focus = document.activeElement;
  const offset = $('.rail')?.scrollLeft || 0;
  const oldSelection = catalog.current;
  const now = room.now();
  const { records } = room.state;
  expiredAt =
    records
      .filter((r) => isActive(r, now))
      .map((r) => r.run.until)
      .sort((a, b) => a - b)[0] ?? 0;
  const held = records.find((r) => r.run.player === room.actor && isActive(r, now));
  if (!room.record(selected)) selected = (held ?? records.find((r) => r.ask) ?? records[0])?.serial;
  const pageTitle =
    tab === 'store'
      ? room.record(selected)?.title
      : tab === 'collection'
        ? 'My records'
        : 'Press vinyl';
  document.title = pageTitle ? pageTitle + ' • Beat the Ask' : 'Beat the Ask';
  top.innerHTML = header(room, tab, prefs.silent);
  if (tab === 'collection') {
    main.innerHTML = collectionView(room);
    const first = contributions(room)[0];
    if (first) dismissContribution(room, first.id);
  } else if (tab === 'press') press.render();
  else
    main.innerHTML =
      contributionNotice(room) + storeView(room, selected, catalog.filter, catalog.expanded);
  refreshPass(room, sheet);
  marketFloor.sync();
  bottom.innerHTML = footer(room);
  if (held && (tab !== 'store' || held.serial !== selected)) showHeld(held);
  catalog.mount(offset, oldSelection);
  listener.reflect();
  restoreShopFocus(focus);
  updateFooter();
  updateClocks();
  clearTimeout(warmTimer);
  if (tab === 'store' && deck.volume && room.record(selected)) {
    warmTimer = setTimeout(() => {
      if (!game.active) listener.warm(room.record(selected));
    }, 240);
  }
}

function showHeld(record) {
  const attrs = `data-serial="${record.serial}"`;
  top.insertAdjacentHTML(
    'beforeend',
    `<div class="resume-line">
    <span>${esc(record.title)}</span><span data-clock="${record.run.until}"></span>
    ${action('return', 'Resume session', 'text-action', attrs)}
    ${tool('cancel', 'x', 'Release record', 'bare', 18, attrs)}
  </div>`,
  );
}

function go(next, serial = null, { close = true } = {}) {
  if (close) sheet.close(true);
  tab = next;
  if (serial && room.record(serial)) {
    selected = serial;
    if (next === 'store' && !catalog.records.some((r) => r.serial === serial)) catalog.filter = 'all';
  }
  saveAddress();
  render();
  catalog.revealSelection(false);
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (close) main.focus({ preventScroll: true });
}
function nextRecord() {
  const records = room.state.records;
  const index = records.findIndex((r) => r.serial === selected);
  const next = [...records.slice(index + 1), ...records.slice(0, index)].find(
    (r) => r.ask && ownerOf(r) !== room.actor && !isActive(r, room.now()),
  );
  if (next) go('store', next.serial);
  else go('collection');
}

function fail(err) {
  if (!(err instanceof Error)) console.error(err);
  sheet.message(err.message || 'Could not complete that action.', true);
}

room.addEventListener('state', render);
room.addEventListener('guest', render);
room.addEventListener('tap', (e) => {
  const { serial } = e.detail;
  marketFloor.tap(room.record(serial));
  if (!document.querySelector('.resume-line,.holder,.hero [data-do="return"],.shelf-flag')) return;
  if (room.record(serial)?.tapCount === 1) render();
});
room.addEventListener('feed', () => {
  updateFooter();
  press.updatePrices();
});
room.addEventListener('network', () => {
  updateFooter();
  marketFloor.sync();
});
room.addEventListener('reconcile', () =>
  sheet.message('Connection interrupted. Checking your signed receipt…'),
);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && room.state && room.linked) room.refresh().catch(() => {});
});
document.addEventListener('input', (e) => {
  if (e.target.matches('[data-fader]')) {
    adjustFader(prefs, e.target.valueAsNumber);
    return applySettings();
  }
  shop.updateField(e.target);
  inspector.field(e.target);
  press.field(e.target);
  if (e.target.id === 'music-seek') listener.seek(e.target.valueAsNumber);
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sheet.locked) return;
  const form = e.target,
    values = new FormData(form);
  try {
    if (form.dataset.form === 'press') await press.submit(values, e.submitter);
    else await shop.submit(form, values, e.submitter);
  } catch (err) {
    fail(err);
  }
});
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-do]');
  if (!el || el.disabled || sheet.locked) return;
  const cmd = el.dataset.do;
  const serial = Number(el.dataset.serial) || selected;
  try {
    switch (cmd) {
      case 'store':
      case 'collection':
      case 'press':
        return go(cmd);
      case 'new-name':
      case 'choose-asset':
      case 'choose-source':
      case 'choose-mix':
      case 'choose-art':
      case 'preview-draft':
        await press.click(cmd, el);
        break;
      case 'select':
        return tab === 'store' ? catalog.select(serial) : go('store', serial);
      case 'previous-record':
      case 'next-record':
        return catalog.cycle(cmd === 'previous-record' ? -1 : 1, cmd);
      case 'filter-market':
        if (listener.mix && catalog.filter !== el.dataset.market) {
          listener.clearMix();
          if (listener.pcm) listener.display();
        }
        return catalog.setFilter(el.dataset.market);
      case 'play-crate':
        return await listener.playCrate(catalog.records, selected);
      case 'view-crate':
        return catalog.toggle();
      case 'engine-info':
        await inspector.click('proof', el, serial);
        break;
      case 'start':
      case 'return':
      case 'watch':
      case 'begin':
      case 'practice':
      case 'leave':
      case 'cancel':
      case 'new-round':
      case 'new-watch':
      case 'one-beat':
      case 'audition':
      case 'keep-take':
      case 'pass-take':
      case 'buy-take':
      case 'retry-take':
        await game.click(cmd, el, serial);
        break;
      case 'next':
        return nextRecord();
      case 'open-png':
        return recordDrop.open();
      case 'play-session':
        return await playSession(room, el, game, go);
      case 'session-board':
        return sessionBoard(room, sheet, Number(el.dataset.serial));
      case 'market-floor':
        return marketFloor.open(serial);
      case 'floor-start':
      case 'floor-watch':
      case 'floor-play':
        return marketFloor.play(el, cmd === 'floor-watch');
      case 'price-history':
        return await historyPlayer.show(serial);
      case 'edition-ab':
        return await historyPlayer.compare(el);
      case 'record-story':
      case 'earlier-steps':
        return await living.show(serial, cmd === 'earlier-steps', el.hasAttribute('data-reload'));
      case 'hear-contribution':
      case 'hear-step':
        return await living.hear(el);
      case 'hide-sale':
        dismissContribution(room, el.dataset.sale);
        $$('.assist-message').forEach((node) => node.remove());
        (sheet.open ? sheet.$('#dialog-title') : main)?.focus({ preventScroll: true });
        break;
      case 'hear-sale':
      case 'open-edition':
      case 'keep-sale':
        await hearSale(room, recordDrop, el, cmd === 'keep-sale');
        break;
      case 'example':
        return recordDrop.open(null, true);
      case 'devnet-replay':
        return recordDrop.open(null, 'devnet');
      case 'race-example':
        return recordDrop.open(null, 'race');
      case 'export':
      case 'save-png':
      case 'save-art':
      case 'save-player':
      case 'save-wav':
      case 'save-midi':
        await exporter.click(cmd, el, serial);
        break;
      case 'full-record': {
        const record = room.record(serial);
        if (!record) throw Error('Record unavailable.');
        const pass = el.hasAttribute('data-assist');
        if (pass && record.assist.player !== room.actor)
          throw Error('That pass has changed. Open the latest recording from My records.');
        listener.close();
        return openAlbum({
          deck,
          record,
          score: pass ? soundData(record, 'backing') : undefined,
          loadStory: pass ? null : () => purchasedDuet(room, record),
          spotlight: el.hasAttribute('data-spotlight'),
          roles: {
            backing:
              (pass ? record.assist : record.backing).player === room.actor ? 'You' : 'Player 1',
            lead:
              record.lead.player === room.actor ? 'You' : record.backing.points ? 'Player 2' : 'Lead',
          },
          operator: room.state.operator,
          mute: muteAlbum,
        });
      }
      case 'listen':
        if (tab === 'store' && el.classList.contains('card-play') && selected !== serial) {
          catalog.select(serial, null, false);
          main.querySelector('.on-deck-now .card-play')?.focus({ preventScroll: true });
        }
        await listener.click(cmd, el, room.record(serial));
        break;
      case 'open-listening':
        go('store', serial);
        return listener.keepOfferVisible();
      case 'previous-preview':
      case 'next-preview': {
        const delta = cmd === 'next-preview' ? 1 : -1;
        if (listener.mix) return await listener.skipMix(delta);
        if (!listener.canSkip()) return;
        const queue = tab === 'collection' ? myRecords(room) : catalog.records;
        const next = catalog.neighbor(delta, listener.record.serial, queue);
        if (!next) return;
        if (tab === 'store') catalog.select(next.serial, null, false);
        await listener.play(next, undefined, { skip: true });
        break;
      }
      case 'music-toggle':
      case 'preview-prices':
      case 'loop':
      case 'stop-music':
      case 'set-side':
        await listener.click(cmd, el, room.record(serial));
        break;
      case 'scroll-left':
      case 'scroll-right':
        return catalog.page(cmd === 'scroll-right' ? 1 : -1);
      case 'fullscreen':
        await toggleScreen();
        break;
      case 'sound':
        prefs.silent = !prefs.silent;
        if (!prefs.silent && !prefs.volume) prefs.volume = 80;
        applySettings();
        break;
      case 'retry':
        await start();
        break;
      case 'info':
      case 'proof':
      case 'how':
      case 'demo-key':
      case 'receipt':
      case 'replay':
      case 'save-receipt':
        await inspector.click(cmd, el, serial);
        break;
      default:
        await shop.click(cmd, el, serial);
    }
  } catch (err) {
    fail(err);
  }
});
async function start() {
  readyToRender = false;
  try {
    await room.open(slot);
    // A demo visitor can inspect a live offer before committing to a
    // round. Preserve an existing reservation and the sold-out view.
    const fromDemo = tab === 'store' && location.hash === '#play-for-less';
    const available =
      fromDemo && !room.state.records.some((r) => game.ownsRun(r))
        ? room.state.records.find(
            (r) => r.ask && !r.external && ownerOf(r) !== room.actor && !isActive(r, room.now()),
          )
        : null;
    if (available) selected = available.serial;
    readyToRender = true;
    render();
    if (tab === 'store' && location.hash === '#market-floor') {
      saveAddress();
      marketFloor.open(selected, true);
    }
    if (fromDemo) saveAddress();
    if (available) game.open(available.serial, 'preview');
  } catch (e) {
    console.error(e);
    main.innerHTML = `<div class="boot"><strong>Store unavailable</strong><span>${esc(e.message)}</span>
      ${quickPlay()}${action('retry', 'Try again', 'btn primary')}</div>`;
  }
}
setInterval(updateClocks, 500);
start();
