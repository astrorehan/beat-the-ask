import { decodePress } from './shared-cut.js';
import { arcadeCard, shareCard } from './social.js';
import { inviteCode, readQrImage } from './read-qr.js';
import { BeatComparison, reviewRound } from './coach.js';
// Unsigned practice. Players can save a PNG or share a practice code.
// The hosted copy loads artwork and music but never calls the shop API.
import { openAlbum } from './album.js';
import { albumScore } from '../audio/album.js';
import { Deck, position } from '../audio/playback.js';
import { soundData } from '../audio/score.js';
import { mixStart, takeLabel, takeMix } from './duet.js';
import { Jam } from './jam.js';
import { replayTarget } from './arcade-race.js';
import { Listener } from './player.js';
import { Catalog } from './crate.js';
import { reflectFader, adjustFader } from './turntable.js';
import { Dialogs } from './dialogs.js';
import { panel, full, saveBlob } from './pieces.js';
import { pngBytes, readPacket } from './sleeve-file.js';
import {
  arcadeFormat,
  arcadePacket,
  restoreTake,
  handoffPrice,
  playbackRecord,
} from './arcade-file.js';
import { openPractice } from './arcade-link.js';
import { copyPractice } from './practice-share.js';
import { printCard } from './challenge-print.js';
import { artSource, esc, icon } from './ui.js';
import { controlForKey } from './take.js';
import { followNote, bindPriceNotes } from './market.js';
import { followGroove } from './arm.js';
import { downloadMusic, filename } from './music-files.js';
import { toggleScreen, releaseScreen, exitOnEscape } from './fullscreen.js';
import {
  house,
  topBar,
  foot,
  arcadeDeck,
  instructions,
  downloads,
  details,
  libraryView,
  readyFor,
  takeDetails,
} from './arcade-view.js';
import { loadPackedArt } from './packed-art.js';

const pageTitle = document.documentElement.hasAttribute('data-shop')
  ? 'Practice arcade'
  : 'Offline arcade';
const $ = (s) => document.querySelector(s);
loadPackedArt($('#player-style'));
const { records, starter, credits } = JSON.parse($('#crate').textContent);
$('#crate').remove();
const empty = { points: 0, player: null, notes: [] };
for (const r of records)
  Object.assign(r, { artist: house, owner: house, assist: empty, lead: empty, backing: empty });
const room = {
  offline: true,
  best: new Map(),
  state: { records, operator: house },
  record(serial) {
    return records.find((r) => r.serial === serial);
  },
  now: Date.now,
};
const main = $('#main'),
  shop = $('#shop'),
  stage = $('#stage');
const sheet = new Dialogs();
bindPriceNotes(sheet.el);
const prefs = { silent: false, reduce: false, captions: true, volume: 80 };
const deck = new Deck(prefs);
const fail = (e) => sheet.message(e?.message || 'Unable to play. Try again.', true);
class ArcadeListener extends Listener {
  reflect() {
    super.reflect();
    for (const row of main.querySelectorAll('[data-entry]')) {
      const active = this.record?.takeId === Number(row.dataset.entry);
      const play = row.querySelector('[data-do=hear-mix]');
      const playing = active && this.playing && this.side === 'b';
      row.classList.toggle('now-playing', active);
      play.innerHTML = playing ? icon('pause', 19) + 'Pause' : icon('headphones', 19) + 'Listen';
      play.setAttribute('aria-pressed', String(playing));
      row.querySelectorAll('.current').forEach((el) => el.classList.remove('current'));
    }
    this.tracks = [...main.querySelectorAll('.now-playing .grade-strip')];
    if (this.tracks.length) this.advanceBars(Math.min(31, Math.floor(this.seconds * 2)));
  }
  advanceBars(index) {
    super.advanceBars(index);
    for (const row of this.tracks || []) {
      row.querySelector('.current')?.classList.remove('current');
      row.children[index]?.classList.add('current');
    }
  }
}
const listener = new ArcadeListener({ room, deck, sheet, fail, el: $('#player') });
listener.unmute = () => {
  if (!deck.volume) sheet.message('Turn sound on to hear the record.');
};
const takes = [];
let selected = 1,
  library = false,
  round,
  receipt,
  events;
const catalog = new Catalog({
  main,
  room,
  prefs,
  choose(serial) {
    selected = serial;
    render();
  },
  refresh: render,
  enabled: () => !library && !sheet.open && stage.hidden,
});
listener.canSkip = () => !library && catalog.records.length > 1;
listener.followMix = (from, r, manual) => {
  if (library || sheet.open || !stage.hidden || catalog.current !== from) return;
  if (!manual && main.querySelector('.hero-actions :is(:focus,:hover),button:active')) return;
  catalog.select(r.serial, null, false);
};

function render() {
  const active = document.activeElement;
  const offset = catalog.rail?.scrollLeft || 0;
  const before = catalog.current;
  const r = room.record(selected);
  document.title = (library ? 'My takes' : r.title) + ' · Beat the Ask · ' + pageTitle;
  $('#top').innerHTML = topBar(prefs.silent, takes.length, library);
  main.innerHTML = library ? libraryView(takes) : arcadeDeck(room, r, catalog);
  catalog.mount(offset, before);
  listener.reflect();
  if (active !== document.body && document.activeElement === document.body) {
    const button = active.dataset.do;
    if (listener.el.contains(active)) active.focus({ preventScroll: true });
    else if (button) {
      const scope = active.closest('.card') ? '[data-card="' + active.dataset.serial + '"] ' : '';
      $(scope + '[data-do="' + CSS.escape(button) + '"]')?.focus({ preventScroll: true });
    }
  }
}
function go(shelf, serial = selected) {
  sheet.close();
  if (library !== shelf) listener.close();
  library = shelf;
  selected = serial;
  if (!catalog.records.some((r) => r.serial === serial)) catalog.filter = 'all';
  render();
  catalog.revealSelection(false);
  window.scrollTo({ top: 0, behavior: 'instant' });
  main.focus({ preventScroll: true });
}
function mute() {
  prefs.silent = !prefs.silent;
  if (!prefs.silent && !prefs.volume) prefs.volume = 80;
  reflectSound();
  return prefs.silent;
}
function reflectSound() {
  deck.configure();
  reflectFader(catalog.art, prefs);
  const title = prefs.silent ? 'Turn sound on' : 'Mute sound';
  for (const button of document.querySelectorAll('[data-do=sound]')) {
    button.title = title;
    button.setAttribute('aria-label', title);
    button.innerHTML = icon(prefs.silent ? 'muted' : 'volume', 22);
  }
}

function setup() {
  const switchPref = (key, text, tip) => `<label class="toggle">
   <span><b>${text}</b><small>${tip}</small></span>
   <input type="checkbox" role="switch" aria-label="${text}" data-pref="${key}" ${prefs[key] ? 'checked' : ''}></label>`;
  return panel(
    'Play settings',
    `<div class="prefs">
   ${switchPref('silent', 'Mute all sound', 'Follow the shapes to play silently.')}
   <label class="field"><span class="row-between"><span>Volume</span><span data-level>${prefs.volume}%</span></span>
     <input type="range" min="0" max="100" data-pref="volume" value="${prefs.volume}" aria-label="Playback volume"></label>
   ${switchPref('reduce', 'Reduce motion', 'Turn off decorative movement and hit effects.')}
   ${switchPref('captions', 'Timing hints', 'Show Early and Late while playing.')}
 </div>${full('close', 'Done', 'check')}`,
  );
}

function about() {
  return panel(
    pageTitle,
    `<p>Eight records from the Beat the Ask catalog. The music comes from archived SOL, ETH and BTC prices. Each 16-second performance changes a practice offer.</p>
  <div class="plate"><h3>The full shop</h3><p>In the connected game, Solana keeps the ownership and payment rules. MagicBlock runs the program that scores each tap during the song.</p></div>
  <p>Practice runs on your device. It has no wallet, signs nothing and never buys a record. You can still make a duet and save the music.</p>
  ${full('close', 'Back to the music', 'record')}`,
  );
}

function baseOf(r) {
  return r.sharedCut ? decodePress(r.sharedCut, records) : room.record(r.serial);
}
function raceTake(saved, source) {
  const src = saved.record.serial;
  const race = replayTarget(saved, baseOf(saved.record));
  if (saved.record.sharedCut) go(true);
  else if (library || selected !== src) go(false, src);
  return playRound(race.base.assist.points ? 2 : 0, race.base, race, source);
}
function playRound(turn, base = room.record(selected), race = null, source = '') {
  sheet.close();
  listener.close();
  closeReceipt();
  events?.abort();
  events = new AbortController();
  round = new Jam({
    stage,
    copy: shop,
    record: base,
    firstPart: turn === 1,
    operator: house,
    deck,
    signal: events.signal,
    setMute: mute,
    report: (message) => sheet.message(message, true),
    onFinish: (result) => finish(result, turn, base, source === 'Recorded first part'),
  });
  round.open(turn === 2 ? base.assist : null, race, readyFor(turn, base, race, source));
}

function finishPart(saved, source) {
  if (!saved || saved.turn !== 1) return;
  if (saved.record.sharedCut) go(true);
  else go(false, saved.record.serial);
  return playRound(2, { ...baseOf(saved.record), assist: saved.record.run }, null, source);
}

// A link opens the ready screen. Playback, the count-in and recording always
// wait for an explicit gesture. Pasting a link never navigates to its host.
function invite(fragment) {
  if (!stage.hidden || sheet.locked) return;
  if (fragment === '#duet') {
    const part = restoreTake(
      {
        format: arcadeFormat,
        cut: records[0].cut,
        turn: 1,
        notes: starter,
        helper: null,
      },
      records,
    );
    return finishPart(part, 'Recorded first part');
  }
  const play = /^#play(?:=([1-8]))?$/.exec(fragment);
  if (play) {
    go(false, Number(play[1]) || 1);
    return playRound(0);
  }
  const saved = { ...openPractice(fragment, records), id: takes.length + 1 };
  if (saved.turn === 3) return playRound(0, saved.record, null, 'Guest pressing');
  takes.push(saved);
  if (saved.turn === 1) return finishPart(saved, 'Shared first part');
  raceTake(saved, 'Shared race');
}
function followInvite() {
  const fragment = location.hash;
  if (!fragment || fragment === '#main' || sheet.open || document.querySelector('.album-sheet[open]'))
    return;
  try {
    invite(fragment);
  } catch (error) {
    fail(error);
  }
}

sheet.el.addEventListener('submit', (event) => {
  event.preventDefault();
  const field = event.target.querySelector('[data-practice-code]');
  if (!field) return;
  const raw = field.value.trim();
  try {
    invite(inviteCode(raw));
  } catch {
    sheet.message('Use a complete practice link or code for this arcade edition.', true);
    field.select();
  }
});

const comparison = new BeatComparison(deck);
const monitor = { token: 0, offset: 0 };
function refreshMonitor(pending) {
  if (!receipt) return;
  const active = !!monitor.part;
  const current = active ? monitor.side : null;
  $('.take-deck .track-art').classList.toggle('is-playing', active);
  $('.take-deck [data-disc-side]').textContent = monitor.side === 'a' ? 'A' : 'B';
  for (const b of stage.querySelectorAll('[data-mix]')) {
    const side = b.dataset.mix;
    const caption = takeLabel(receipt.record, side);
    b.setAttribute('aria-pressed', String(side === current));
    b.setAttribute('aria-label', (side === current ? 'Pause ' : 'Listen to ') + caption);
    b.innerHTML =
      (side === pending
        ? '<span class="loader"></span>'
        : icon(side === current ? 'pause' : 'play', 17)) + caption;
  }
  const flag = $('[data-hearing]');
  flag.hidden = !current;
  if (current) flag.innerHTML = icon('meter', 17) + takeLabel(receipt.record, current);
  if (!current) $('.take-plot i.current')?.classList.remove('current');
}
function highlight() {
  if (!monitor.part || !receipt) return;
  const t = position(monitor.part, deck.outputNow());
  const index = Math.min(31, Math.floor(t * 2));
  if (index !== monitor.index) {
    monitor.index = index;
    $('.take-plot i.current')?.classList.remove('current');
    stage.querySelectorAll('.take-plot i')[index]?.classList.add('current');
    followGroove($('.take-deck .pickup'), (index + 1) / 32);
  }
  monitor.frame = requestAnimationFrame(highlight);
}
function stopMonitor() {
  comparison.stop();
  monitor.token++;
  cancelAnimationFrame(monitor.frame);
  monitor.part?.stop(0.017);
  monitor.part = null;
  monitor.index = -1;
}
async function audition(side) {
  comparison.stop();
  if (!deck.volume) return sheet.message('Turn sound on to hear your take.');
  deck.ensure();
  if (monitor.part && monitor.side === side) {
    monitor.offset = position(monitor.part, deck.outputNow());
    stopMonitor();
    return refreshMonitor();
  }
  const token = ++monitor.token;
  refreshMonitor(side);
  try {
    const pcm = await deck.cache.get(
      takeMix(receipt.record, receipt.turn === 1 && side === 'run' ? 'pass' : side),
    );
    if (token !== monitor.token) return;
    const timing = mixStart(monitor.part, deck.clock, monitor.offset);
    stopMonitor();
    monitor.side = side;
    const part = deck.part(pcm, {
      ...timing,
      fade: 0.017,
      onend: () => {
        if (monitor.part !== part) return;
        monitor.part = null;
        monitor.offset = 0;
        refreshMonitor();
      },
    });
    monitor.part = part;
    highlight();
  } finally {
    if (receipt) refreshMonitor();
  }
}
function finish({ summary, score, challenge }, turn, base, starter) {
  events.abort();
  const run = { player: turn === 2 ? 'second' : 'first', points: summary.points, notes: score.lead };
  const record = { ...base, run, lead: run, backing: turn === 2 ? base.assist : empty };
  const coaching = reviewRound(record, {
    mode: 'arcade-' + turn,
    goal: challenge?.goal,
    passing: turn === 1,
  });
  receipt = { record, turn, id: takes.length + 1, race: challenge, coaching, starter };
  if (run.points) {
    takes.push(receipt);
    if (!record.sharedCut)
      room.best.set(record.serial, Math.max(room.best.get(record.serial) || 0, run.points));
  }
  monitor.offset = 0;
  monitor.side = 'a';
  shop.hidden = true;
  stage.hidden = false;
  stage.setAttribute('aria-label', 'Performance result');
  stage.innerHTML = takeDetails(room, receipt, prefs);
  stage.scrollTop = 0;
  stage.focus({ preventScroll: true });
  if (run.points) {
    deck.chime();
    deck.cache.get(soundData(playbackRecord(receipt), 'b')).catch(() => {});
    if (starter && deck.volume) {
      // Let the player hear the same performance with only the guitar changing.
      audition('buyer')
        .then(() => {
          const first = monitor.part;
          if (!first) return;
          const version = monitor.token;
          setTimeout(() => {
            if (
              version === monitor.token &&
              monitor.part === first &&
              !sheet.open &&
              !document.hidden
            )
              audition('run').catch(fail);
          }, 4000);
        })
        .catch(fail);
    }
  }
}
function closeReceipt() {
  if (!receipt) return;
  stopMonitor();
  deck.stopCues();
  releaseScreen();
  receipt = null;
  stage.hidden = true;
  stage.removeAttribute('aria-label');
  stage.replaceChildren();
  shop.hidden = false;
}
function leave() {
  const custom = receipt?.record.sharedCut;
  closeReceipt();
  go(!!custom);
}
// Imported results can be raced and heard, but never count as a personal best.
// Use only the bundled artwork and listing. Nothing in the PNG is executed.
sheet.el.addEventListener('change', async (event) => {
  const field = event.target;
  if (!field.matches('[data-read-qr]') || !field.files?.length || sheet.locked) return;
  const file = field.files[0],
    tick = sheet.tick;
  field.value = '';
  field.disabled = true;
  const label = field.previousElementSibling;
  label.textContent = 'Reading QR image…';
  try {
    const code = await readQrImage(file);
    if (tick === sheet.tick) invite(code);
  } catch (error) {
    if (tick === sheet.tick) sheet.message(error.message, true);
  } finally {
    field.disabled = false;
    label.textContent = 'Read QR image';
  }
});
const opener = $('#open-take');
async function openTake(file) {
  if (
    !file ||
    !stage.hidden ||
    sheet.open ||
    sheet.locked ||
    document.querySelector('.album-sheet[open]')
  )
    return;
  await sheet.write(null, async () => {
    const saved = restoreTake(readPacket(await pngBytes(file)), records);
    if (!stage.hidden) return;
    takes.push({ ...saved, id: takes.length + 1 });
    go(true);
    sheet.message('Opened ' + saved.record.title + ' · Unsigned arcade take.');
  });
}
opener.addEventListener('change', () => {
  const file = opener.files[0];
  opener.value = '';
  openTake(file).catch(fail);
});
for (const event of ['dragover', 'drop'])
  document.addEventListener(event, (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    if (event === 'drop') openTake(e.dataTransfer.files[0]).catch(fail);
    else e.dataTransfer.dropEffect = stage.hidden && !sheet.open && !sheet.locked ? 'copy' : 'none';
  });

async function saveTake(saved) {
  const r = saved.record;
  const race = replayTarget(saved, baseOf(r));
  const blob = await printCard({
    r,
    race: { ...race, notes: r.run.notes, points: r.run.points },
    operator: house,
    source: artSource(r, house),
    packet: arcadePacket(saved),
    heading: ['ARCADE SOLO', 'ARCADE · FIRST PART', 'ARCADE DUET'][saved.turn],
    handoff: saved.turn === 1 ? handoffPrice(r) : null,
    instruction:
      saved.turn === 1
        ? 'Open in My takes and choose Add part.'
        : 'Open this PNG in the arcade under My takes.',
  });
  saveBlob(blob, filename(r) + '-Arcade-' + saved.id + '.png');
  sheet.message('Playable PNG ready. Send the original file to keep the notes.');
}
const takeById = (id) => takes[Number(id) - 1];
async function handle(button) {
  const cmd = button.dataset.do;
  const serial = Number(button.dataset.serial) || selected;
  const r =
    listener.el.contains(button) && listener.record?.sharedCut
      ? listener.record
      : room.record(serial);
  const saved = takeById(button.dataset.track);
  if (sheet.locked || button.disabled) return;
  if (cmd === 'full-record') {
    const cut = saved?.record ?? r;
    if (!cut) throw Error('Record unavailable.');
    listener.close();
    if (receipt) {
      stopMonitor();
      refreshMonitor();
    }
    return openAlbum({
      deck,
      record: cut,
      operator: house,
      score: albumScore(cut, saved?.turn === 1),
      practice: !!saved,
      spotlight: button.hasAttribute('data-spotlight'),
      roles: {
        backing: saved?.turn === 1 && !saved.imported ? 'You' : 'Player 1',
        lead: saved?.imported ? (saved.turn === 2 ? 'Player 2' : 'Lead') : 'You',
      },
      terms: saved?.turn === 2 ? cut : undefined,
      mute,
    });
  }
  if (stage.contains(button)) {
    if (!receipt) return; // The active Jam owns its stage controls.
    const { record, turn } = receipt;
    switch (cmd) {
      case 'sound':
        return mute();
      case 'fullscreen':
        return toggleScreen();
      case 'leave':
        return leave();
      case 'again':
        return playRound(
          turn,
          turn === 2 ? { ...baseOf(record), assist: record.assist } : baseOf(record),
          receipt.race,
          receipt.starter ? 'Recorded first part' : '',
        );
      case 'handoff':
        return playRound(2, { ...baseOf(record), assist: record.run });
      case 'one-beat':
        if (comparison.button) return comparison.stop();
        stopMonitor();
        refreshMonitor();
        return comparison.play(button, record, receipt.coaching);
      case 'audition':
        return audition(button.dataset.mix);
      case 'save-mix':
        return sheet.show(downloads(record, 'b', receipt.id, receipt));
      case 'race-take':
        return raceTake(receipt);
    }
    return;
  }
  switch (cmd) {
    case 'close':
      return sheet.close();
    case 'store':
      return go(false);
    case 'library':
      return go(true);
    case 'open-take':
      return opener.click();
    case 'open-code':
      return sheet.show(
        panel(
          'Open a practice code',
          `<form class="form-stack">
        <label class="field">Arcade link or code
          <input type="text" data-practice-code data-first-focus required maxlength="768" autocomplete="off" spellcheck="false" placeholder="#race=…, #duet=… or #press=…"></label>
        <p class="hint">Play an unsigned challenge or add your part to a duet. Nothing is sent to a store.</p>
        <button class="btn primary" type="submit">${icon('play', 18)}Open practice</button>
      </form>
      <label class="btn outline card-reader">${icon('record', 18)}<span>Read QR image</span>
        <input data-read-qr type="file" accept="image/png,image/jpeg,image/webp" aria-label="Read QR image">
      </label>
      <p class="hint">Choose a screenshot or saved card. The image stays on this device.</p>`,
        ),
      );
    case 'share-card':
      if (!saved) throw Error('Reopen the take before sharing.');
      return shareCard(() => arcadeCard(saved, house));
    case 'copy-invite':
      return sheet.message(await copyPractice(button));
    case 'finish-part':
      return finishPart(saved);
    case 'sample-duet':
      return invite('#duet');
    case 'save-arcade-png':
      if (!saved) return;
      return sheet.write(button, () => saveTake(saved));
    case 'start':
    case 'duet':
      if (library || serial !== selected) go(false, serial);
      return playRound(cmd === 'duet' ? 1 : 0);
    case 'select':
      return catalog.select(serial);
    case 'previous-record':
    case 'next-record':
      return catalog.cycle(cmd === 'previous-record' ? -1 : 1, cmd);
    case 'view-crate':
      return catalog.toggle();
    case 'scroll-left':
    case 'scroll-right':
      return catalog.page(cmd === 'scroll-left' ? -1 : 1);
    case 'filter-market':
      if (listener.mix && catalog.filter !== button.dataset.market) {
        listener.clearMix();
        if (listener.pcm) listener.display();
      }
      return catalog.setFilter(button.dataset.market);
    case 'play-crate':
      return listener.playCrate(catalog.records, selected);
    case 'listen':
      if (button.classList.contains('card-play') && serial !== selected) {
        catalog.select(serial, null, false);
        main.querySelector('.on-deck-now .card-play')?.focus({ preventScroll: true });
      }
      return listener.click(cmd, button, r);
    case 'open-listening':
      if (r?.sharedCut)
        return main
          .querySelector('[data-entry="' + r.takeId + '"]')
          ?.scrollIntoView({ block: 'nearest' });
      go(false, serial);
      return listener.keepOfferVisible();
    case 'previous-preview':
    case 'next-preview': {
      const delta = cmd === 'next-preview' ? 1 : -1;
      if (listener.mix) return listener.skipMix(delta);
      if (!listener.canSkip()) return;
      const next = catalog.neighbor(delta, listener.record.serial);
      if (!next) return;
      catalog.select(next.serial, null, false);
      return listener.play(next, undefined, { skip: true });
    }
    case 'music-toggle':
    case 'loop':
    case 'preview-prices':
    case 'stop-music':
    case 'set-side':
      return listener.click(cmd, button, r);
    case 'sound':
      return mute();
    case 'prefs':
      return sheet.show(setup());
    case 'about':
    case 'engine-info':
      return sheet.show(about());
    case 'credits':
      return sheet.show(
        panel(
          'Credits',
          `<p>Solana and MagicBlock marks belong to their respective owners. The original art and arrangements use the instruments credited below.</p><pre class="arcade-notices">${esc(credits)}</pre>`,
          { width: 'large' },
        ),
      );
    case 'how':
      return sheet.show(instructions(r));
    case 'info':
      if (listener.playing) listener.pause();
      return sheet.show(details(r));
    case 'note': {
      if (listener.playing) listener.pause();
      deck.note(r, 0, Number(button.dataset.lane));
      button.classList.add('played');
      setTimeout(() => button.classList.remove('played'), 145);
      return;
    }
    case 'export': {
      const current = listener.el.contains(button) ? listener.record : r;
      const side = listener.el.contains(button) ? listener.side : 'a';
      return sheet.show(
        downloads(current, side, current.takeId ?? -current.serial, takeById(current.takeId)),
      );
    }
    case 'race-take':
      return raceTake(saved);
    case 'save-mix':
      return sheet.show(downloads(saved.record, 'b', saved.id, saved));
    case 'hear-mix': {
      if (listener.record?.takeId === saved.id && listener.side === 'b') return listener.toggle();
      return listener.play({ ...playbackRecord(saved), takeId: saved.id }, 'b', { force: true });
    }
    case 'wav':
    case 'mid': {
      const record = saved ? playbackRecord(saved) : room.record(-Number(button.dataset.track));
      return sheet.write(button, async () => {
        await downloadMusic(deck, record, button.dataset.side, cmd);
        sheet.message('Music ready. Check your downloads.');
      });
    }
  }
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-do]');
  if (button) handle(button).catch(fail);
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'music-seek') listener.seek(el.valueAsNumber);
  if (el.id === 'sample') {
    const r = room.record(selected);
    followNote(sheet.el, r, el.valueAsNumber);
    try {
      deck.note(r, el.valueAsNumber);
    } catch (err) {
      fail(err);
    }
  }
  if (el.matches('[data-fader]')) {
    adjustFader(prefs, el.valueAsNumber);
    return reflectSound();
  }
  if (el.dataset.pref) {
    const key = el.dataset.pref;
    if (key === 'silent') return mute();
    prefs[key] = key === 'volume' ? el.valueAsNumber : el.checked;
    if (key === 'volume') sheet.$('[data-level]').textContent = prefs.volume + '%';
    document.documentElement.classList.toggle('reduce-motion', prefs.reduce);
    reflectSound();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.repeat || e.isComposing) return;
  if (sheet.open) {
    const lane = controlForKey(e);
    const pad = lane >= 0 && sheet.$(`[data-lane="${lane}"]`);
    if (pad) {
      e.preventDefault();
      pad.click();
    }
    return;
  }
  if (receipt && e.key === 'Escape' && !exitOnEscape(e)) {
    e.preventDefault();
    leave();
  }
});
$('#footer').innerHTML = foot();
render();
window.addEventListener('hashchange', followInvite);
followInvite();
