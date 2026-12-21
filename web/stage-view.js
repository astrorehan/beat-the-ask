import { ASSETS, KEYS, credits } from '../shared/rules.js';
import {
  action,
  esc,
  icon,
  tool,
  skin,
  sleeve,
  vinyl,
  turntable,
  wordmark,
  marketIcon,
  magicIcon,
  coin,
  dollars,
  quote,
  unit,
  recordInfo,
} from './ui.js';
import { full } from './pieces.js';
import { KEYSKIN, FORMS, shape, marketPlot } from './market.js';
import { setting } from './setting.js';
import { screenControl } from './fullscreen.js';

// Shrink only the fractional part. Changing from 108 to 106.63 must
// never change the board height or move the timing line on a phone.
export function stageCredits(n) {
  const [whole, fraction] = credits(n).split('.');
  return whole + (fraction ? '<small class="hundredths">.' + fraction + '</small>' : '') + ' ' + unit;
}

export function stageTop(room, r, prefs, mode) {
  const soundLabel = prefs.silent ? 'Turn sound on' : 'Mute sound';
  const leave = ['ready', 'watch', 'released'].includes(mode) ? 'Back' : 'Leave';
  const session = room.offline
    ? room.challenge
      ? 'Practice race'
      : 'Practice'
    : room.state.cluster === 'devnet'
      ? 'Devnet'
      : 'Local play';
  const local =
    room.state.cluster === 'devnet'
      ? 'Asia devnet'
      : room.state.cluster === 'local-rpc'
        ? 'Local validators'
        : 'Local MagicSVM';
  const confirmation = (small = false) =>
    `<span class="tap-status${small ? ' tap-status-small' : ''}" ${small ? 'data-compact-er' : 'data-er'}>${session}</span>`;
  return `<div class="stage-top">
  <div class="stage-brand">${wordmark}</div>
  <div class="stage-title">
    ${sleeve(r, room.state.operator, { small: true })}
    <div>
     <h1 id="track-title">${esc(r.title)}</h1>
     <div class="stage-record-info">${confirmation(true)}${recordInfo(r)}</div>
    </div>
  </div>
  <div class="stage-menu">
    <div class="stage-network" title="${room.offline ? 'Unsigned practice copy' : 'Solana · MagicBlock · ' + local}">
     <span class="engine-marks" aria-hidden="true">${marketIcon(2, 18)}${magicIcon(22)}</span>
     ${confirmation()}
    </div>
    ${tool('sound', prefs.silent ? 'muted' : 'volume', soundLabel, 'bare deck-button', 21)}
    ${screenControl()}
    ${action('leave', icon('x', 18) + '<span>' + leave + '</span>', 'stage-leave deck-button', `aria-label="${leave} game" title="${leave} · Esc"`)}
  </div>
 </div>`;
}

export function gameArt(room, r) {
  return `<div class="track-art">
   <div class="on-deck">
    ${vinyl(r)}
    <div class="sleeve">${sleeve(r, room.state.operator, { hi: true })}</div>
   </div>
  </div>`;
}

export function trackCard(room, r) {
  const status = r.sharedCut ? 'Unsigned pressing' : r.source === 2 ? 'Live press' : 'Archive press';
  return `<aside class="track-card" aria-label="Record and market prices">
    <div class="track-art">${turntable(r, room.state.operator)}</div>
    <div class="source-score">
     <div class="market-now">
       <span>${marketIcon(r.asset, 18)} ${ASSETS[r.asset]}/USD</span>
       <b data-spot>${dollars(r.prices[0], r.asset)}</b>
     </div>
     <div class="source-roll">
        ${marketPlot(r.prices, r.lanes, { showLanes: false })}
        <i data-head style="--note:0"></i>
     </div>
      <div class="source-footer">
        <span>${icon('chart', 15)} ${status}</span><span data-market-key>32 prices</span>
     </div>
    </div>
    <div class="record-cue">${icon('meter', 19)}<span data-deck-cue>${r.assist?.points ? 'Playing with an assist' : 'Side A · Market melody'}</span></div>
   </aside>`;
}

function streakPanel() {
  return `<div class="streak-panel">
   <div class="combo">
    <span class="score-label">${icon('flame', 21)} Combo</span>
    <strong><span data-combo>0</span><small>×</small></strong>
    <div class="combo-charge" aria-hidden="true">${'<i></i>'.repeat(8)}</div>
   </div>
   <div class="counts">
     <div><i></i><span>Perfect</span><b data-perfect>0</b></div>
     <div><i></i><span>Good</span><b data-good>0</b></div>
     <div><i></i><span>Miss</span><b data-missed>0</b></div>
   </div>
 </div>`;
}
function racer(slot) {
  return `<span class="guest-face guest-${slot}" aria-hidden="true"><span class="lead-crown"></span></span>`;
}
function opponent(race, publicPrice) {
  const title = Number.isInteger(race.takeId)
    ? 'Take #' + race.takeId
    : race.rival
      ? 'Friend'
      : 'Buyer';
  return `<div class="rival" data-rival>
    ${racer(2)}
    <div class="rival-title"><span class="score-label">${title}</span><small>Replay</small></div>
    <b data-rival-price>${stageCredits(publicPrice)}</b>
    <span data-margin>Tied</span>
  </div>`;
}
export function pricePanel(room, r, watch = false) {
  const recording = !r.ask;
  const race = room.challenge;
  const { publicPrice } = quote(r);
  const label = recording
    ? 'Your score'
    : watch
      ? 'Player price'
      : race
        ? 'Your offer'
        : 'Your price';
  const start = credits(publicPrice);
  const goal = credits(r.minimum);
  const help = publicPrice < r.ask ? 'Assisted' : 'Start';
  return `<aside class="stage-score" aria-label="Performance">
   <div class="price-ticket">
    <div class="offer-now">
      ${race ? racer(1) : ''}
      <div class="price-title">
        <span class="score-label"><span class="score-symbol">${recording ? icon('record', 19) : coin}</span><span data-personal>${label}</span></span>
        <span class="savings" data-cut hidden></span>
      </div>
      <div class="current-amount" data-amount>${recording ? '0 <span>/ 64</span>' : stageCredits(publicPrice)}</div>
      <div class="offer-details" data-offer-details>${race?.label ?? (recording ? 'Record a new Side B' : publicPrice < r.ask ? credits(r.ask - publicPrice) + ' cr passed on' : 'Hit notes to save')}</div>
    </div>
    ${race ? opponent(race, publicPrice) : ''}
    <div class="score-range">
      <div class="score-rail"><i data-earned></i><b></b></div>
      <div class="range-key">
        <span data-upper>${recording ? '0 pts' : help + ' · ' + start}</span>
        <span data-lower>${recording ? '64 pts' : 'Min · ' + goal}</span>
      </div>
    </div>
   </div>
   ${streakPanel()}
   <div class="score-foot">${icon('secure', 16)}<span data-score-hint>${race ? 'Unsigned challenge' : room.offline ? 'Practice · Your jam' : watch ? 'Watching live' : 'Test credits · Free to play'}</span></div>
 </aside>`;
}
function playKeys(watch) {
  return `<div class="pads" role="group" aria-label="Play keys">
    ${KEYS.map(
      (
        name,
        i,
      ) => `<button type="button" data-pad="${i}" class="pad" style="--key:${KEYSKIN[i]}" aria-label="${name}, ${FORMS[i]}" aria-keyshortcuts="${name}" ${watch ? 'disabled' : ''}>
      <span class="pad-cap">${shape(i, 23)}<span>${name}</span></span>
    </button>`,
    ).join('')}
  </div>`;
}
function board(watch) {
  return `<div class="beat-board">
    <canvas class="track-bed" aria-hidden="true"></canvas>
    <canvas id="notes" width="420" height="510" role="img" aria-label="Notes falling toward the white timing line"></canvas>
    <div data-countdown hidden></div>
    <div class="strike-copy" data-judgement></div>
    ${watch ? '' : '<div data-ready-anchor></div>'}
   </div>`;
}
function timeStrip(watch) {
  return `<div class="time-strip">
   <span class="stage-time-label" data-meter-type>${watch ? 'Watching' : 'Ready'}</span>
   <div class="time-history" aria-hidden="true">
     <div class="beat-slots">${'<i></i>'.repeat(32)}</div>
     <div class="time-fill"><i></i></div>
     <div data-callout></div>
   </div>
   <span class="stage-time-left">${icon('time', 15)}<span data-left>0:16</span></span>
 </div>`;
}
export function frameView(room, r, prefs, mode = 'ready') {
  const watch = mode === 'watch';
  return `<div class="game-screen playing-screen${room.challenge ? ' race-screen' : ''}" style="${skin(r.artwork)}" data-state="${mode}" data-mode="${room.challenge ? 'challenge' : r.ask ? 'sale' : 'score'}">
   ${setting(r, 'stage-setting')}
   ${stageTop(room, r, prefs, mode)}
   <div class="arena">
     ${trackCard(room, r)}
     <div class="instrument">
       ${timeStrip(watch)}
       ${board(watch)}
       ${playKeys(watch)}
       <p class="pad-tip" data-pad-tip>Hit the shapes on the white line</p>
     </div>
     ${pricePanel(room, r, watch)}
   </div>
 </div>`;
}

function practiceKeys(checks) {
  const labels = checks.map(({ lane, grade, delta, hint }, i) => {
    const result = hint || ['Miss', 'Good', 'Perfect'][grade];
    const offset = delta ? `, ${Math.abs(delta)} ms ${delta < 0 ? 'early' : 'late'}` : '';
    return `${i + 1}. ${KEYS[lane]}, ${result}${offset}`;
  });
  return `<div class="practice-checks" role="img" aria-label="${esc(labels.join('. '))}">
    ${checks
      .map(
        (
          { lane, grade },
          i,
        ) => `<span data-hit="${grade}" title="${esc(labels[i])}" style="--key:${KEYSKIN[lane]}">
      <b>${KEYS[lane]}</b>${icon(grade === 2 ? 'sparkle' : grade ? 'check' : 'x', 13)}
    </span>`,
      )
      .join('')}
  </div>`;
}
export function readyCard(r, { practice, hint, done, advice, checks, heading, prompt } = {}) {
  const own = !r.ask;
  const title = practice
    ? 'Sound check'
    : heading
      ? esc(heading)
      : own
        ? 'Make it yours'
        : 'Play for less';
  const subtitle = practice
    ? esc(advice)
    : prompt
      ? esc(prompt)
      : own
        ? 'Record your own Side B.'
        : 'Each hit brings the price down.';
  const note = r.lanes[0];
  return `<div class="ready-card">
    ${
      practice && checks
        ? practiceKeys(checks)
        : `<div class="first-key" style="--key:${KEYSKIN[note]}">
      <span>First key</span><b>${shape(note, 16)} ${KEYS[note]}</b>
    </div>`
    }
    <h2 id="ready-title">${title}</h2>
    <p><b>${practice ? `${done} of 8 hits in practice.` : 'Tap the matching key on the white line.'}</b> ${subtitle}</p>
    <div class="ready-actions">
     ${action('begin', icon('play', 18) + 'Start · 16 sec<kbd aria-hidden="true">Space</kbd>', 'btn primary', 'aria-keyshortcuts="Space"')}
     ${action('practice', icon('meter', 18) + (practice ? 'Practice again' : 'Practice · 8 notes'), 'btn outline')}
    </div>
    <small>${esc(hint ?? (own ? 'You decide whether to keep this take.' : 'Buy, pass a top score or leave for free.'))}</small>
  </div>`;
}
export function waitingCard(copy = 'Loading music…') {
  return `<div class="ready-card waiting" role="status"><span class="loader"></span><p>${esc(copy)}</p></div>`;
}
export function expiredCard(r, watch, reason) {
  return `<div class="ready-card ended">
   ${icon('time', 28)}
   <h2>${watch ? 'Session ended' : 'Record released'}</h2>
   <p>${esc(reason)}</p>
   ${!watch ? full('new-round', 'Try again', 'retry') : ''}
   ${full('leave', 'Back to the store', 'back', 'outline')}
 </div>`;
}
