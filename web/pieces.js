import { soundStyle } from '../audio/catalog.js';
import { ASSETS, validListing } from '../shared/rules.js';
import { action, avatar, clip, esc, icon, marketIcon, pad, skin, sleeve, tool } from './ui.js';

export const attr = (name, value) =>
  value === undefined || value === null ? '' : ` data-${name}="${esc(value)}"`;
export const dataID = (record) => attr('serial', record?.serial ?? record);
export const one = (cmd, label, symbol = '', classes = 'outline', extras = '') =>
  action(cmd, (symbol ? icon(symbol, 19) : '') + label, 'btn ' + classes, extras);
export const full = (cmd, label, symbol = '', classes = 'primary', extras = '') =>
  one(cmd, label, symbol, classes + ' full', extras);
export const submit = (label, symbol = '', cls = '') =>
  `<button type="submit" data-submit class="btn primary full ${cls}">${symbol ? icon(symbol, 19) : ''}${label}</button>`;
export const panel = (title, content, { back, eyebrow, art, classes = '', width = '' } = {}) => `
  <div class="panel ${classes}" data-size="${width}" ${art == null ? '' : `style="${skin(art)}"`}>
  <div class="panel-head">${back ? tool(back, 'left', 'Back', 'bare', 22) : ''}
    <div class="panel-title">
     ${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}
     <h2 id="dialog-title" tabindex="-1">${esc(title)}</h2>
    </div>
    ${tool('close', 'x', 'Close', 'close-btn deck-button', 21)}
  </div>
  <div class="panel-body">${content}</div>
  <div class="panel-message" hidden role="alert"></div></div>`;
export function tip(body, kind = 'info') {
  return `<div class="tip ${kind}">${icon(kind === 'success' ? 'check' : kind === 'quiet' ? 'record' : kind === 'error' ? 'info' : kind, 19)}<span>${body}</span></div>`;
}
export function line(name, content, cls = '') {
  return `<div class="line ${cls}"><dt>${name}</dt><dd>${content}</dd></div>`;
}
export const pair = (lines, cls = '') => `<dl class="lines ${cls}">${lines.join('')}</dl>`;
export const keyButton = (address, title = 'address', limit = 5) => {
  if (!address) return '—';
  return action(
    'copy',
    `<code>${esc(clip(address, limit))}</code>${icon('copy', 15)}`,
    'address',
    `title="${esc(address)}" aria-label="Copy ${esc(title)}"${attr('copy', address)}`,
  );
};
export const menuItem = (cmd, symbol, title, subtitle = '', attrs = '', end = 'right') =>
  action(
    cmd,
    `<span class="menu-icon">${icon(symbol, 21)}</span><span class="menu-text"><b>${title}</b>${subtitle ? `<small>${subtitle}</small>` : ''}</span>${end ? icon(end, 17) : ''}`,
    'menu-item',
    attrs,
  );
export const receiptLink = (id, title = 'Signed receipt', subtitle = '') =>
  id ? menuItem('receipt', 'receipt', title, subtitle, attr('receipt', id)) : '';
export const rowButtons = (...buttons) => `<div class="btn-row">${buttons.join('')}</div>`;
export const menu = (...items) => `<div class="menu">${items.filter(Boolean).join('')}</div>`;
export const textAction = (cmd, label, opts = '') => action(cmd, label, 'text-action', opts);
export const checked = (condition) => (condition ? ' checked' : '');
export const numericUnits = (input, decimals = 2) => {
  const clean = String(input).trim();
  const [integer, fraction = '', ...extra] = clean.split('.');
  if (extra.length || !/^\d+$/.test(integer) || !/^\d*$/.test(fraction) || fraction.length > decimals)
    return NaN;
  const result = Number(integer + fraction.padEnd(2, '0'));
  return Number.isSafeInteger(result) ? result : NaN;
};
export function shareLink(serial, slot = null) {
  const url = new URL(location.origin + location.pathname);
  if (serial) url.searchParams.set('record', serial);
  if (slot === 2) url.searchParams.set('guest', '2');
  return url.toString();
}
export function otherGuest(room, serial = null, label = null) {
  const slot = room.guest.slot === 2 ? 1 : 2;
  return `<a href="${esc(shareLink(serial, slot))}" target="_blank" rel="noopener" class="other-guest">${avatar(slot, 24)}<span>${label || `Open as Guest ${slot}`}</span>${icon('diagonal', 18)}</a>`;
}
export function recordBar(room, rec, { symbol, cmd = 'listen', display, copy } = {}) {
  const side = rec.backing.points ? 'Duet' : rec.lead.points ? 'Both sides' : 'Side A';
  return `<div class="record-bar" style="${skin(rec.artwork)}">
    ${sleeve(rec, room.state.operator, { small: true })}
    <div class="bar-label">
      <small>1 OF 1\u3000/\u3000BTA–${pad(rec.serial)}</small>
      <strong>${esc(rec.title)}</strong>
      <span>${copy || `${marketIcon(rec.asset, 14)}<span>${ASSETS[rec.asset]}/USD · ${soundStyle(rec).replaceAll(' ', '&nbsp;')} · ${side.replaceAll(' ', '&nbsp;')}</span>`}</span>
    </div>
    ${cmd ? tool(cmd, symbol ?? 'play', display ?? 'Preview ' + rec.title, 'round bar-play', 18, dataID(rec)) : ''}
  </div>`;
}

export function listingInputs(ask = 128, minimum = 64, prefix = 'terms') {
  return `<div class="fields">
    <label class="field" for="${prefix}-ask">Asking price<span class="num">
      <input id="${prefix}-ask" inputmode="numeric" type="number" name="ask" min="3" max="1000" step="1" required value="${ask}"><span>cr</span>
    </span></label>
    <label class="field" for="${prefix}-min">Lowest price<span class="num">
      <input id="${prefix}-min" inputmode="numeric" type="number" name="minimum" min="1" max="998" step="1" required value="${minimum}"><span>cr</span>
    </span></label>
    </div><p class="hint">Whole credits. Ask up to 1,000 cr and leave at least 2 cr between prices.</p>`;
}
export function terms(fields) {
  const ask = numericUnits(fields.get('ask'), 0),
    minimum = numericUnits(fields.get('minimum'), 0);
  if (!validListing(ask, minimum))
    throw Error('Use whole credits. Leave at least 2 cr between prices.');
  return { ask, minimum };
}

export function timeLeft(until, now) {
  const s = Math.max(0, Math.ceil((until - now) / 1000));
  return `${Math.floor(s / 60)}:${pad(s % 60, 2)}`;
}

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.download = name;
  a.href = url;
  a.hidden = true;
  const root = document.querySelector('dialog[open]') || document.body;
  root.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
