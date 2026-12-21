import { KEYS, credits, price } from '../shared/rules.js';
import {
  songButton,
  action,
  esc,
  icon,
  tool,
  magicIcon,
  marketIcon,
  money,
  wordmark,
  portrait,
  sleeve,
  skin,
} from './ui.js';
import { one, full, panel, dataID, rowButtons } from './pieces.js';
import { hero, catalogShelf, priceBlock } from './store.js';
import { playerPanel, receiptTicket, resultQuote } from './offer.js';
import { stageTop } from './stage-view.js';
import { handoffPrice } from './arcade-file.js';
import { practiceShare } from './practice-share.js';
import { raceSummary } from './arcade-race.js';
import { setting } from './setting.js';
import { celebrate } from './celebrate.js';
import { partName } from './duet.js';
import { colorKey, gradeStrip, marketMap, FORMS } from './market.js';

export const house = 'house';
export const mode = (turn) => ['Solo', 'Player 1', 'Player 2'][turn];
const pair = `<span class="arcade-pair" aria-hidden="true">${portrait(1)}${portrait(2)}</span>`;

export function topBar(silent, count, takes) {
  return `<div class="wrap masthead">
    ${action('store', wordmark, 'brand', 'aria-label="Beat the Ask home"')}
    <nav class="nav" aria-label="Arcade">
     ${action('store', icon('record') + 'Records', 'tab', takes ? '' : 'aria-current="page"')}
     ${action('library', icon('waveform') + 'My takes' + (count ? `<span class="take-size">${count}</span>` : ''), 'tab', takes ? 'aria-current="page"' : '')}
     ${action('how', icon('help') + 'How to play', 'tab')}
    </nav>
    <div class="account-group">
     ${tool('sound', silent ? 'muted' : 'volume', silent ? 'Turn sound on' : 'Mute sound', 'bare audio-toggle', 21)}
     ${tool('prefs', 'settings', 'Settings', 'bare', 20)}
    </div>
   </div>`;
}
export function foot() {
  const hosted = document.documentElement.hasAttribute('data-shop');
  return `<div class="wrap footer-content">
     ${action('about', marketIcon(2, 17) + 'Solana <i></i>' + magicIcon(21) + (hosted ? 'MagicBlock <b>Arcade</b>' : 'MagicBlock <b>Offline</b>'), 'footer-proof')}
     <div class="footer-links"><span>Archived prices · Practice only</span>
       ${hosted ? `<a class="text-action" href="/">${document.documentElement.hasAttribute('data-site') ? 'Back to demo' : 'Back to store'}</a>` : ''}
       ${action('credits', 'Credits', 'text-action')}
     </div>
   </div>`;
}
function arcadeOffer(r) {
  return `${priceBlock(r)}
    <div class="hero-actions">
      ${action('start', icon('play') + 'Play solo<kbd aria-hidden="true">' + icon('enter', 16) + '</kbd>', 'btn primary play-action', dataID(r) + ' aria-keyshortcuts="Enter"')}
      ${one('duet', 'Play duet', 'headphones', 'outline buy-action', dataID(r))}
    </div>`;
}
export function arcadeDeck(room, r, catalog) {
  const queue = catalog.records;
  return `<div class="store">
    ${hero(r, room, queue, arcadeOffer)}
    ${catalogShelf(room, r, queue, catalog.filter, catalog.expanded)}
  </div>`;
}

export function readyFor(turn, r, race, source) {
  const hint = r.sharedCut
    ? 'Guest pressing · Unsigned practice'
    : source
      ? source + ' · Unsigned practice'
      : 'Practice · No credits move';
  if (race)
    return {
      heading: race.label,
      prompt: source
        ? 'Race a friend from the same offer.'
        : `Race take #${race.takeId}. The lower offer wins.`,
      hint,
    };
  if (turn === 2)
    return {
      heading: source ? 'Finish the duet' : 'Player 2',
      prompt:
        source === 'Recorded first part'
          ? 'Guitar lowered 128 to 108 cr. Add piano in 16 seconds.'
          : `Start at ${credits(price(r.ask, r.minimum, r.assist.points).publicPrice)} cr. Add your ${partName(r).toLowerCase()} part.`,
      hint,
    };
  if (turn === 1)
    return {
      heading: 'Player 1',
      prompt:
        'Play the ' +
        partName(r, true).toLowerCase() +
        ' part. Lower the starting price for Player 2.',
      hint,
    };
  return { heading: 'Play for less', prompt: 'Each hit brings the price down.', hint };
}

const takeId = (id) => `data-track="${id}"`;
export function takeDetails(room, entry, prefs) {
  const { record: r, turn, id } = entry;
  const points = r.run.points;
  const feature =
    points && songButton(r, { extra: takeId(id), feature: turn === 2 ? 'duet' : 'part' });
  const { next, forward, total, seller, helper, extra } = resultQuote(room, r);
  const versus = entry.race && raceSummary(entry.race, total);
  const resultLabel = versus
    ? icon(versus.won ? 'trophy' : 'target', 20) + 'Race · Take #' + entry.race.takeId
    : (turn ? portrait(turn) : icon('record', 20)) +
      '<span>' +
      mode(turn) +
      ' · ' +
      (turn === 2 ? 'Duet' : 'Unsigned practice') +
      '</span>';
  const caption = !points
    ? 'Hit a note to keep a performance in My takes.'
    : turn === 1
      ? `Share ${credits(forward)} cr of your discount. Player 2 starts at <strong>${credits(next)} cr</strong>.`
      : turn === 2
        ? r.assist.player === 'first' && entry.starter
          ? `Guitar saved you ${credits(extra)} cr · Solo ${credits(total + extra)} → Duet ${credits(total)} cr`
          : `Practice split · Seller ${credits(seller)} cr · Player 1 ${credits(helper)} cr`
        : 'Saved in My takes for this session.';
  const main = !points
    ? full('again', 'Try again', 'retry')
    : turn === 1
      ? full('handoff', 'Pass to Player 2', 'gift')
      : full('save-mix', turn === 2 ? 'Share duet' : 'Share Side B', 'share', 'primary', takeId(id));
  return `<div class="game-screen take-screen" style="${skin(r.artwork)}" data-state="offer">
    ${setting(r, 'stage-setting')}${(versus ? versus.won : points >= 32) ? celebrate(points >= 58 ? 38 : 22) : ''}
    ${stageTop(room, r, prefs, 'offer')}
    <div class="result-layout" data-points="${points}" data-winner="${!!versus?.won}">
      ${playerPanel(room, r, false, versus?.title, entry.coaching)}
      <div class="ticket-column">
        <div class="arcade-result-name">${resultLabel}</div>
        ${receiptTicket(room, r)}
        <div class="ticket-actions">
          <div class="offer-buttons">${main}
           ${points && turn === 1 ? full('save-mix', 'Share my part', 'share', 'outline', takeId(id)) : ''}
           ${points && turn !== 1 ? full('race-take', 'Race this take', 'bolt', 'outline') : ''}
          </div>
          <p class="pass-info">${versus ? versus.detail : caption}</p>
          <div class="ticket-exits">
           ${feature || ''}
           ${points ? action('again', icon('retry', 16) + (feature ? 'Retry' : 'Try again'), 'text-action') : ''}
           ${action('leave', feature ? 'Records' : 'Back to records', 'text-action')}
          </div>
        </div>
      </div>
    </div>
  </div>`;
}
export function libraryView(entries) {
  return `<section class="wrap session-takes" aria-labelledby="session-title">
    <div class="page-head"><div><h1 id="session-title">My takes</h1><p>Save a PNG to keep a take or share a playable challenge.</p></div>
      <nav class="take-imports" aria-label="Open a practice take">
       ${one('open-code', 'Open code', 'link')}
       ${one('open-take', 'Open PNG', 'folder')}
      </nav>
    </div>
    ${
      entries.length
        ? `<div class="session-list">${entries
            .toReversed()
            .map(
              ({
                id,
                record: r,
                turn,
                imported,
              }) => `<article class="saved-take" data-entry="${id}" style="${skin(r.artwork)}" aria-label="Take ${id}, ${esc(r.title)}">
      ${sleeve(r, house, { small: true })}
      <div class="saved-name"><small>${r.sharedCut ? 'Guest cut · ' : ''}${imported ? 'Imported' : '#' + id} · ${turn === 2 ? 'Duet' : turn === 1 ? 'First part' : 'Solo'} · ${r.run.points}/64</small>
       <h2>${esc(r.title)}</h2></div>
      <div class="take-plot saved-lines">
        ${gradeStrip(r.run.notes, r.lanes)}
        ${turn === 2 ? gradeStrip(r.backing.notes, r.lanes) : ''}
      </div>
      <div class="saved-offer"><small>${turn === 1 ? 'Player 2' : 'Offer'}</small><b>${money(turn === 1 ? handoffPrice(r) : price(r.ask, r.minimum, r.assist.points, r.run.points).total)}</b></div>
      <div class="take-buttons">
        ${one('hear-mix', 'Listen', 'headphones', 'outline', takeId(id))}
        ${turn === 1 ? one('finish-part', 'Add part', 'plus', 'primary', takeId(id)) : ''}
        ${one('race-take', 'Race', 'bolt', turn === 1 ? 'outline' : 'primary', takeId(id))}
        ${tool('save-mix', 'share', 'Share or save take #' + id, 'save-audio', 20, takeId(id))}
      </div>
     </article>`,
            )
            .join('')}</div>`
        : `<div class="no-takes">
       ${pair}<h2>Play your first record</h2><p>Hit a note to record Side B, or open a playable PNG from the arcade.</p>
       ${one('store', 'Pick a record', 'record', 'primary')}
     </div>`
    }
   </section>`;
}
export function instructions(r) {
  const step = (n, heading, details) =>
    `<section class="help-step"><span class="step-marker">${n}</span><div><h3>${heading}</h3><p>${details}</p></div></section>`;
  return panel(
    'How to play',
    `
    ${step(1, 'Listen for the market', '32 prices make a 16-second song. In the store, tap the sleeve to listen and drag the vinyl to seek. Try the four keys here.')}
    <div class="help-keys" role="group" aria-label="Try the four notes">${KEYS.map((key, i) => action('note', colorKey(i), 'demo-key', `data-lane="${i}" aria-keyshortcuts="${key}" aria-label="Play ${key}, ${FORMS[i]}"`)).join('')}</div>
    ${step(2, 'Lower your offer', 'Press the matching key or tap the shape as it crosses the white line. Perfect earns 2 points, Good earns 1. Try eight practice notes before going for all 32.')}
    ${step(3, 'Pass the keyboard', 'Choose Play duet to give the second player a lower starting price and your melody. Both of you play the same record. Hear the result on Side B.')}
    <p class="hint">Offers are for practice. There are no purchases. Listen to your performances in My takes and save them before closing the tab.</p>
    ${full('start', 'Play solo', 'play', 'primary', dataID(r))}
    ${full('duet', 'Play duet', 'headphones', 'outline', dataID(r))}`,
    { classes: 'tutorial' },
  );
}
export function details(r) {
  return panel(
    r.title,
    `<p class="hint">Drag the chart to hear each note.</p>
  ${marketMap(r)}
  ${full('export', 'Download Side A', 'download', 'outline', dataID(r))}
  ${full('start', 'Play solo', 'play', 'primary', dataID(r))}
  ${full('duet', 'Play duet', 'headphones', 'outline', dataID(r))}`,
    { art: r.artwork, width: 'large' },
  );
}
export function downloads(r, side, id, saved = null) {
  const prefix =
    side === 'b'
      ? saved?.turn === 1
        ? 'First part · ' + partName(r, true)
        : r.backing.points
          ? 'Side B · Duet'
          : 'Side B · Your take'
      : side === 'assist'
        ? 'Assist · Player 1'
        : 'Side A · Original';
  const source = takeId(id) + ` data-side="${side}"`;
  return panel(
    saved && side === 'b' ? 'Share & save' : 'Save music',
    `<div class="row-between">
  <strong>${esc(r.title)}</strong><span class="hint">${prefix}</span></div>
  ${
    id > 0 && side === 'b'
      ? `${saved ? practiceShare(saved) : ''}
     ${full('save-arcade-png', 'Save playable PNG', 'record', 'primary', source)}`
      : ''
  }
  ${songButton(r, { extra: takeId(id), wide: true })}
  <p class="hint">16-second stereo audio or editable notes</p>
  ${rowButtons(one('wav', 'WAV', 'waveform', 'outline', source), one('mid', 'MIDI', 'keyboard', 'outline', source))}`,
    { art: r.artwork },
  );
}
