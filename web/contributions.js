import { credits, price } from '../shared/rules.js';
import { action, esc, icon, excerpt, sleeve, skin, pad, tool } from './ui.js';
import { one, attr, dataID, saveBlob } from './pieces.js';
import { collectEdition, saleEdition } from './edition.js';
import { saleCopy } from './portable-document.js';
import { partName } from './duet.js';
import { filename } from './music-files.js';

export function contributions(room) {
  const actor = room.actor;
  return room.state.history.filter(
    (event) =>
      event.action === 'buy' &&
      event.sale?.helper === actor &&
      event.sale.buyer !== actor &&
      event.recording?.latest === event.id,
  );
}

// A buyer's later overdub, relisting or transfer must not rewrite the duet
// they bought. Only an assisted performance with a distinct player qualifies.
export function purchasedDuets(room) {
  return room.state.history.filter(
    (event) =>
      event.action === 'buy' &&
      event.sale?.buyer === room.actor &&
      event.sale.helper &&
      event.sale.helper !== room.actor &&
      event.sale.score &&
      event.sale.assistance &&
      event.recording?.latest === event.id &&
      event.recording.lead === event.id &&
      event.recording.backing,
  );
}

function seenKey(room) {
  return 'bta.heard.' + room.state.operator + '.' + room.actor;
}
const acknowledged = new Map();
export function dismissContribution(room, id) {
  const key = seenKey(room);
  acknowledged.set(key, id);
  try {
    localStorage.setItem(key, id);
  } catch {}
}
function assistLine(room, event) {
  const q = event.sale;
  const saved = price(q.original, q.minimum, q.assistance, q.score).extra;
  const part = partName(room.record(event.serial), !!q.score);
  const benefit = saved
    ? 'saved the buyer ' + credits(saved) + ' cr.'
    : 'is on Side B. The buyer reached the minimum.';
  const own = q.reward ? 'You earned ' + credits(q.reward) + ' cr.' : 'No extra reward.';
  return `<strong>${esc(event.title)} sold for ${credits(q.price)} cr</strong>
    <span>Your ${part} part (${q.assistance}/64) ${benefit}</span> <span>${own}</span>`;
}
export function contributionNotice(room) {
  const first = contributions(room)[0];
  if (!first) return '';
  const key = seenKey(room);
  let seen = acknowledged.get(key);
  try {
    seen = localStorage.getItem(key) || seen;
  } catch {}
  if (first.id === seen) return '';
  return saleNotice(room, first, false);
}
function saleNotice(room, first, pass) {
  const id = attr('sale', first.id);
  return `<div class="${pass ? 'in-pass' : 'wrap assist-message'}"><div class="assist-news">
     ${icon('waveform', 23)}
     <div role="status">${assistLine(room, first)}</div>
     <div class="assist-links">
       ${action('hear-contribution', icon('play', 14) + (first.sale.score ? 'Hear your duet' : 'Hear your part'), 'life-play', id)}
       ${action('collection', 'My records' + icon('right', 16), 'text-action', id)}
     </div>
     ${pass ? '' : tool('hide-sale', 'x', 'Dismiss sale notice', 'bare', 18, id)}
  </div></div>`;
}
export function refreshPass(room, sheet) {
  const invite = sheet.$('[data-open-pass]');
  if (!invite || sheet.locked) return;
  const { pass, record } = sheet.$('.celebration[data-pass]').dataset;
  const current = room.record(Number(record));
  if (
    !current ||
    current.revision <= Number(invite.dataset.openPass) ||
    current.proof.assist === pass
  )
    return;
  // The shop may have moved on to another sale while the helper was
  // reading the receipt. Only credit the voice from this specific pass.
  const sale = contributions(room).find(
    ({ recording }) => recording.lead === pass || recording.backing === pass,
  );
  const focused = invite.contains(document.activeElement);
  invite.outerHTML = sale
    ? saleNotice(room, sale, true)
    : '<p role="status">This pass is no longer open. Check the record story to hear your original take.</p>';
  if (focused) sheet.$('#dialog-title').focus({ preventScroll: true });
}
export function saleHistory(room, sales, bought = false) {
  if (!sales.length) return '';
  const row = (ev) => {
    const r = room.record(ev.serial);
    if (!r) return '';
    const q = ev.sale;
    const saved = price(q.original, q.minimum, q.assistance, q.score).extra;
    const attrs = dataID(r) + attr('sale', ev.id);
    const detail = bought
      ? `You played ${q.score}/64 with a ${q.assistance}/64 helper. <b>Paid ${credits(q.price)} cr</b>`
      : `${saved ? 'You saved the buyer ' + credits(saved) + ' cr.' : 'The buyer reached the minimum.'}
        ${q.reward ? '<b>+' + credits(q.reward) + ' cr for you</b>' : 'No extra reward.'}`;
    return `<article class="completed-cut" style="${skin(r.artwork)}">
      <div class="completed-art">${sleeve(r, room.state.operator, { small: true })}</div>
      <div class="completed-info">
        <small>BTA–${pad(r.serial)} · ${excerpt(ev.ts)}</small>
        <h3>${esc(ev.title)}</h3>
        <p>${detail}</p>
      </div>
      <div class="completed-actions">
        ${one('hear-sale', q.score ? 'Open duet' : 'Open record', 'headphones', 'primary', attrs)}
        ${tool('keep-sale', 'download', 'Save the original player for ' + ev.title, 'round', 19, attrs)}
        ${tool('receipt', 'receipt', 'Check sale receipt for ' + ev.title, 'round', 19, attr('receipt', ev.id))}
      </div>
    </article>`;
  };
  return `<section class="crate-section assisted-cuts${bought ? ' bought-duets' : ''}">
    <h2>${bought ? 'Duets you bought' : 'Sales you helped'} <small>${sales.length}</small></h2>
    <p class="hint">Hear the recording as it sold, even after a new take or transfer. Older takes stay in the record story after they leave recent activity.</p>
    <div class="completed-list">${sales.map(row).join('')}</div>
  </section>`;
}
export async function hearSale(room, drop, button, download) {
  const actor = room.actor;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try {
    const event =
      button.dataset.sale &&
      [...contributions(room), ...purchasedDuets(room)].find(
        (item) => item.id === button.dataset.sale,
      );
    let source;
    if (button.dataset.do === 'open-edition') {
      const record = room.record(Number(button.dataset.serial));
      if (!record) throw Error('The record is unavailable.');
      source = { record, edition: await collectEdition(room, record) };
    } else {
      if (!event) throw Error('The sale is no longer in recent activity.');
      source = await saleEdition(room, event);
    }
    const copy = await saleCopy(source, download);
    if (room.actor !== actor || !button.isConnected || drop.dialog.open || drop.sheet.open) return;
    if (download) {
      const file = filename(source.record) + '-Sale-' + event.id.slice(0, 8) + '.html';
      saveBlob(new Blob([copy], { type: 'text/html;charset=utf-8' }), file);
    } else drop.open(null, false, copy, !!event);
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}
