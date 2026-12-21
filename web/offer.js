import { coachPanel } from './coach.js';
import { credits, price, review } from '../shared/rules.js';
import { action, esc, icon, pad, skin, ownerOf, quote, money, balanceOf } from './ui.js';
import { attr, one, full, timeLeft, dataID } from './pieces.js';
import { gradeStrip } from './market.js';
import { receiptPrice } from './take.js';
import { stageTop, gameArt, stageCredits } from './stage-view.js';
import { setting } from './setting.js';
import { celebrate, medal } from './celebrate.js';
import { canCompare, canHearPass, partName, takeLabel } from './duet.js';

export function playerPanel(room, r, watch = false, verdict = '', coaching = null, timing = null) {
  const results = review(r.run.notes),
    points = r.run.points;
  const heading = watch
    ? 'Live take'
    : points === 64
      ? 'Perfect take'
      : results.best === 32
        ? 'Full combo'
        : points >= 50
          ? 'Great take'
          : points > 0
            ? 'Your take'
            : 'One more spin?';
  const pass = !room.offline && !watch && canHearPass(r);
  const mixes = pass
    ? ['a', 'run', 'pass']
    : canCompare(r)
      ? ['a', 'buyer', 'run']
      : points
        ? ['a', 'run']
        : ['a'];
  return `<div class="take-panel">
   <div class="take-deck">
     ${gameArt(room, r)}
     ${medal(points)}
   </div>
   <div class="take-main">
    <div class="summary-heading">
      <h2>${verdict ? esc(verdict) : heading}</h2>
      <span class="take-count"><b>${points}</b> / 64</span>
      <span data-hearing hidden></span>
    </div>
    <div class="take-plot">
      ${gradeStrip(r.run.notes, r.lanes)}
    </div>
    <div class="final-stats">
      <div><b>${results.perfect}</b><span>Perfect</span></div>
      <div><b>${results.good}</b><span>Good</span></div>
      <div><b>${results.missed}</b><span>Miss</span></div>
      <div><b>${results.best}×</b><span><span class="best-word">Best </span>Combo</span></div>
    </div>
    ${timing && !room.offline ? turnSummary(timing, room.state.cluster) : ''}
    <div class="auditions" role="group" aria-label="Preview each side">
      ${mixes.map((side) => one('audition', takeLabel(r, side, pass), 'play', 'outline', attr('mix', side))).join('')}
    </div>
    ${coachPanel(r, coaching)}
   </div>
 </div>`;
}

function turnSummary({ median, count, vm }, cluster) {
  const engine = vm ? 'MagicSVM' : cluster === 'devnet' ? 'MagicBlock Asia' : 'Local MagicBlock ER';
  const metric = vm ? 'VM execution' : 'rollup confirmation';
  return `<div class="turn-timing">
    <span>${engine} · ${count} ${count === 1 ? 'tap' : 'taps'}</span>
    <span>Median ${metric} <b>${median.toFixed(vm ? 3 : 2)} ms</b></span>
  </div>`;
}

function ticketRow(text, value, cls = '') {
  return `<div class="ticket-row ${cls}"><span>${text}</span><b>${value}</b></div>`;
}
export function resultQuote(room, r) {
  const sale = receiptPrice(r);
  const high = r.run.points > r.assist.points;
  const next = price(r.ask, r.minimum, r.run.points);
  return {
    ...sale,
    canPass: high,
    forward: high ? sale.publicPrice - next.publicPrice : 0,
    next: next.publicPrice,
    affordable: balanceOf(room) >= sale.total,
  };
}
export function receiptTicket(room, r, watch = false) {
  const own = !r.ask;
  const { total, personal, publicPrice, saved, helper, extra } = resultQuote(room, r);
  const reached = total === r.minimum;
  const headline = watch ? 'Guest price' : reached ? 'Lowest price' : 'Your price';
  const recording = r.run.points > 0;
  const lines = own
    ? `
     <h2>${recording ? 'Keep this take?' : 'Side B is waiting'}</h2>
     <p>${recording ? 'Keep the timing of this performance on the record. You can play it again or pass the record on.' : 'Hit at least one note to record a new Side B. Your current record is unchanged.'}</p>`
    : `<div class="ticket-breakdown">
       ${ticketRow('Asking price', money(r.ask))}
       ${r.ask > publicPrice ? ticketRow('Shared discount', '−' + money(r.ask - publicPrice), 'reduction') : ''}
       ${ticketRow(watch ? 'Performance' : 'Your play', (personal ? '−' : '') + money(personal), personal ? 'reduction' : '')}
       </div>
       <div class="ticket-rule"></div>
       <div class="ticket-sum">
        <div><strong>${headline}</strong>
         <small class="${saved ? 'ticket-saving' : ''}">${saved ? 'Saved ' + credits(saved) + ' cr' : 'No discount'}</small></div>
        <span class="ticket-price" data-total="${total}">${stageCredits(total)}</span>
       </div>`;
  return `<div class="paper-sleeve">
    <div class="ticket-paper">
      <div class="ticket-top">
       <span>${icon('record', 18)} BTA–${pad(r.serial)}</span>
       <span class="ticket-groove" aria-hidden="true">${r.lanes.map((l) => `<i style="--bar:${l + 1}"></i>`).join('')}</span>
       <span>${own ? 'SIDE B' : '1 OF 1'}</span>
      </div>
      ${lines}
      ${!own && (helper || canCompare(r)) ? `<div class="ticket-credit">${icon('gift', 16)} <span>Solo price <b>${credits(total + extra)} cr</b> · ${credits(helper)} cr to helper</span></div>` : ''}
    </div>
  </div>`;
}
export function timerRow(r, now) {
  return `<div class="offer-clock">
    <span>${icon('time', 17)} <span data-deadline>${timeLeft(r.run.until, now)}</span></span>
    <div><i data-deadline-bar></i></div>
    <span>Time to decide</span>
  </div>`;
}
function choices(room, r) {
  const { canPass, forward, total, next, publicPrice, affordable } = resultQuote(room, r);
  const own = !r.ask;
  const title = own ? 'Keep Side B' : 'Buy for ' + credits(total) + ' cr';
  const primary = own ? r.run.points > 0 : affordable && (!room.concert || !!r.run.attempted);
  const assist = r.assist.points;
  const eligible = !own && canPass;
  const explain =
    room.concert && !r.run.attempted
      ? 'Confirm a tap before buying in this room.'
      : own
        ? 'You already own this record. No credits will be spent.'
        : canHearPass(r)
          ? `${affordable ? 'Keep the ' + partName(r).toLowerCase() + ' or pass' : 'Pass'} the ${partName(r, true).toLowerCase()} part. The next player starts at <strong>${credits(next)} cr</strong>. You may earn a share.`
          : eligible
            ? assist
              ? `Pass to ${r.assist.player === r.run.player ? 'improve your own score' : 'replace the current helper'}. Next price <strong>${credits(publicPrice)} → ${credits(next)} cr</strong>.`
              : `Pass to start the next player at <strong>${credits(next)} cr</strong>. You may earn a share.`
            : assist
              ? `Only the best pass stays. Beat ${assist}/64 to lower the next price.`
              : 'Hit a note to pass a discount on. Leaving is always free.';
  const attrs = dataID(r) + attr('revision', r.revision) + attr('expected', total);
  return `<div class="ticket-actions">
    <div class="offer-buttons">
     ${!own && !affordable ? `<p class="shortfall">You’re ${credits(total - balanceOf(room))} cr short. No payment was made.</p>` : ''}
     ${primary ? full(own ? 'keep-take' : 'buy-take', title, own ? 'record' : 'bag', 'primary', attrs) : ''}
     ${eligible ? full('pass-take', 'Pass it on · −' + credits(forward) + ' cr', 'gift', primary ? 'outline' : 'primary', attrs) : ''}
     ${primary || eligible ? '' : full('retry-take', 'Try again', 'retry', 'primary', attrs)}
    </div>
     <p class="pass-info">${explain}</p>
     <div class="ticket-exits">
      ${primary || eligible ? action('retry-take', icon('retry', 16) + 'Try again', 'text-action', attrs) : ''}
      ${action('leave', 'Leave for free', 'text-action')}
     </div>
    </div>`;
}
function result(room, r, prefs, watch, coaching, timing) {
  return `<div class="game-screen take-screen" style="${skin(r.artwork)}" data-state="${watch ? 'watch-offer' : 'offer'}">
    ${setting(r, 'stage-setting')}
    ${!watch && r.run.points >= 32 ? celebrate(r.run.points >= 58 ? 38 : 22) : ''}
    ${stageTop(room, r, prefs, watch ? 'watch' : 'offer')}
    <div class="result-layout" data-points="${r.run.points}">
      ${playerPanel(room, r, watch, '', coaching, timing)}
      <div class="ticket-column">
        ${timerRow(r, room.now())}
        ${receiptTicket(room, r, watch)}
        ${
          watch
            ? `<div class="waiting-player">
          <h2>Waiting for the player</h2>
          <p>Stay here to play next if they pass the discount on.</p>
          ${full('leave', 'Back to the store', 'back', 'outline')}</div>`
            : choices(room, r)
        }
      </div>
    </div>
  </div>`;
}
export const offerView = (room, r, prefs, coaching, timing) =>
  result(room, r, prefs, false, coaching, timing);
export const watchView = (room, r, prefs, coaching, timing) =>
  result(room, r, prefs, true, coaching, timing);

export function handoffView(
  room,
  r,
  prefs,
  { passed = false, purchased = false, home = false } = {},
) {
  const price = quote(r);
  const held = r.run.until > room.now();
  const canPlay = (ownerOf(r) === room.actor ? !r.ask : r.ask) && !r.external && !held;
  let title = home ? 'Record released' : purchased ? 'Sold!' : passed ? 'Your turn' : 'The set ended';
  let message = home
    ? 'The session expired. You weren’t charged.'
    : purchased
      ? `${esc(r.title)} sold for ${credits(r.sale.price)} cr. You can still listen to both sides.`
      : passed
        ? `The best pass brings the starting price to <strong>${credits(price.publicPrice)} cr</strong>, down from the seller’s ${credits(r.ask)} cr. Play to add your part.`
        : 'The previous guest has finished. The record is available again.';
  if (home && !r.run.attempted) message = 'No key was received in time. You can try again for free.';
  if (held) {
    title = 'Another guest is playing';
    message = 'A new guest just started. You can join as a listener.';
  }
  return `<div class="game-screen take-screen" style="${skin(r.artwork)}" data-state="handoff">
   ${setting(r, 'stage-setting')}
   ${stageTop(room, r, prefs, 'released')}
   <div class="next-round">
     ${gameArt(room, r)}
     <div class="handoff-body">
     <div class="handoff-mark">${icon(held ? 'waveform' : home ? 'time' : purchased ? 'bag' : passed ? 'gift' : 'record', 18)} BTA–${pad(r.serial)}</div>
     <h2>${esc(title)}</h2><p>${message}</p>
     <div class="next-actions">
       ${canPlay ? full('new-round', home ? 'Try again' : 'Play for less', 'play') : ''}
       ${held ? full('new-watch', 'Watch live', 'waveform') : ''}
       ${full('leave', 'Back to store', 'back', 'outline')}
     </div></div>
   </div></div>`;
}
