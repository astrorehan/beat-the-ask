import { arrangement, soundStyle } from '../audio/catalog.js';
import { ASSETS, credits, price, GIFT } from '../shared/rules.js';
import { marketIcon } from './marks.js';
import { pickup } from './arm.js';
export { badge, marketIcon, magicIcon, coin, wordmark } from './marks.js';

export const ALBUMS = [
  'Afterglow',
  'Low Orbit',
  'High Tide',
  'Stereo Bloom',
  'Hot Lap',
  'Velour',
  'Signal Path',
  'Red Shift',
];
export const PALETTE = [
  ['#ff6436', '#6c2b21', '#240f16', '#ffa274'],
  ['#508efe', '#183b7f', '#0d1631', '#9dbfff'],
  ['#3fe7d0', '#095967', '#0a1f27', '#8be4d5'],
  ['#c4f64d', '#4b611f', '#141d11', '#ddfe88'],
  ['#ff4142', '#842813', '#28110d', '#ffb466'],
  ['#ff89c5', '#732e59', '#250f25', '#ffaddb'],
  ['#71deb4', '#21604d', '#0b211b', '#99f2c2'],
  ['#ff4441', '#771a23', '#27090e', '#ff9686'],
];
export const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (v) => ESC[v]);
export const pad = (n, digits = 3) => String(n).padStart(digits, '0');
export const clip = (id, k = 4) => (id ? id.slice(0, k) + '…' + id.slice(-k) : '—');
export const timeUTC = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ') + ' UTC';
export const excerpt = (ms) =>
  new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(ms)) + ' UTC';
export const quote = (r) => price(r.ask, r.minimum, r.assist?.points ?? 0);
export const ownerOf = (r) => (r.external ? r.externalOwner : r.owner);
export const isActive = (r, now) => r?.run?.until > now;
export const isStock = (r, operator) => r.artist === operator && r.title === ALBUMS[r.artwork];
export const getSkin = (index) => PALETTE[index] ?? PALETTE[0];
export function skin(index) {
  const [label, color, shadow, tint] = getSkin(index);
  return `--label:${label};--color:${color};--shadow:${shadow};--tint:${tint};`;
}
const symbols = {
  expand:
    '<path d="M3 9V4a1 1 0 0 1 1-1h5m6 0h5a1 1 0 0 1 1 1v5M3 15v5a1 1 0 0 0 1 1h5m6 0h5a1 1 0 0 0 1-1v-5"/>',
  shrink:
    '<path d="M8.7 3v4.7a1 1 0 0 1-1 1H3M15.3 3v4.7a1 1 0 0 0 1 1H21m-18 6.6h4.7a1 1 0 0 1 1 1V21m6.6 0v-4.7a1 1 0 0 1 1-1H21"/>',
  bolt: '<path fill="currentColor" stroke="none" d="M15 1.5 3.7 13.8q-.6.8.45.8h6l-1 7.8 11.19-12.1q.68-.89-.49-.89h-6Z"/>',
  meter: '<path d="M2.5 13.5v-3M7.25 17.5v-11M12 21V3M16.75 16V8M21.5 14v-4" stroke-width="2.5"/>',
  chart: '<path d="M2.5 3.5v17h19M6 14l4.25-5 4.35 2.9L21 5M15.7 5H21v5.2"/>',
  shuffle:
    '<path d="M3 6h1.6c5.8 0 8.4 12 14 12h2M18 15l3 3-3 3M3 18h1.6c2.17 0 3.8-1.65 5.1-3.38M14.5 8.7C15.65 7.06 17 6 18.6 6H21m-3-3 3 3-3 3"/>',
  enter: '<path d="M20 5v8a2 2 0 0 1-2 2H4m5-5-5 5 5 5" stroke-width="2.35"/>',
  flame:
    '<path d="M12.4 2.15c.82 4.52-3.95 5.17-3 10.5-1.78-.63-2.93-2.21-3.3-3.4A7.6 7.6 0 0 0 4.2 15a7.71 7.71 0 0 0 15.42 0c0-5.86-3.86-10.5-7.22-12.85Z"/><path d="M9.2 19.5c-.16-2 1-3.91 3.21-5.39.91 1.86 2.53 3.02 2.34 5.39"/>',
  target:
    '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.7"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
  trophy:
    '<path d="M6 3.5h12V9a6 6 0 0 1-12 0V3.5ZM6 5H2q0 7 5.5 7M18 5h4q0 7-5.5 7M12 15v4M8 21h8M9 19h6"/>',
  turntable:
    '<rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="10" cy="12" r="5"/><circle cx="10" cy="12" r="1" fill="currentColor"/><path d="M18.5 8v6l-2 2"/>',
  music:
    '<path d="M9 17V6l12-3v11M9 10l12-3"/><ellipse cx="5.7" cy="18" rx="3.3" ry="2.8"/><ellipse cx="17.7" cy="15" rx="3.3" ry="2.8"/>',

  folder:
    '<path d="M3 18V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v2M2 19l2-8h18l-2 8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z"/>',
  repeat: '<path d="M3 11V9a4 4 0 0 1 4-4h13l-3-3m3 3-3 3m4 5v2a4 4 0 0 1-4 4H4l3 3m-3-3 3-3"/>',
  forward:
    '<path fill="currentColor" stroke="none" d="M4 5a1 1 0 0 1 1.5-.85l11 7a1 1 0 0 1 0 1.7l-11 7A1 1 0 0 1 4 19Z"/><path d="M19 5v14" stroke-width="2.6"/>',
  rewind:
    '<path fill="currentColor" stroke="none" d="M20 5a1 1 0 0 0-1.5-.85l-11 7a1 1 0 0 0 0 1.7l11 7A1 1 0 0 0 20 19Z"/><path d="M5 5v14" stroke-width="2.6"/>',
  play: '<path fill="currentColor" stroke="none" d="M5 4a2 2 0 0 1 3-1.7l13 8a2 2 0 0 1 0 3.4l-13 8A2 2 0 0 1 5 20Z"/>',
  pause:
    '<path fill="currentColor" stroke="none" d="M5 4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1Zm9 0a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1Z"/>',
  record:
    '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.8"/><path d="M5.6 12A6.4 6.4 0 0 1 12 5.6M18.4 12a6.4 6.4 0 0 1-6.4 6.4"/>',
  crate: '<path d="M4 9V5h16v4M7 5V2.5h10V5M2 9h20l-1 12H3ZM9 13h6"/>',
  shelf: '<path d="M3 4h4v16H3zM11 4v16M15 5l3-.75L22 19l-3.3 1Z"/>',
  stack: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  shop: '<path d="M3 11v9h18v-9M2 9l2-6h16l2 6a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0ZM7 9l1-6M12 3v6M17 9l-1-6M10 20v-6h4v6"/>',
  volume: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6M19 5q7 7 0 14"/>',
  muted: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 9l6 6M22 9l-6 6"/>',
  settings:
    '<path d="M3 7h7M16 7h5M3 17h3M12 17h9"/><circle cx="13" cy="7" r="3"/><circle cx="9" cy="17" r="3"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  x: '<path d="M5.5 5.5l13 13m0-13-13 13"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  back: '<path d="M21 12H4m7-7-7 7 7 7"/>',
  diagonal: '<path d="M5 19 18 6M7 6h11v11"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .5-1 2M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 10v7m0-10h.01"/>',
  pulse: '<path d="M2 13h4l4-9 4 16 3-10 2 3h3"/>',
  waveform: '<path d="M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4"/>',
  time: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3.5 2"/>',
  bank: '<path d="M3 8v11a2 2 0 0 0 2 2h15V7H5a2 2 0 0 1 0-4h12v4m3 4h-5a3 3 0 0 0 0 6h5M16 14h.1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 8a5 5 0 1 0 0 8M12 5v2m0 10v2"/>',
  bag: '<path d="M4 8h16l1 13H3ZM8 10V7a4 4 0 0 1 8 0v3"/>',
  tag: '<path d="M20 4v8l-9 9-8-8 9-9Z"/><circle cx="15.5" cy="8.5" r="1.2"/>',
  share:
    '<circle cx="5" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m7.5 10.5 8-4M7.5 13.5l8 4"/>',
  link: '<path d="m10 14 4-4m-2-3 2-2a4 4 0 1 1 6 6l-3 3M7 10l-3 3a4 4 0 0 0 6 6l2-2"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M5 16H4a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2h10a1 1 0 0 1 1 1v1"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  retry: '<path d="M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6"/>',
  secure: '<path d="m12 2 8 4v6q0 6-8 10-8-4-8-10V6Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>',
  receipt: '<path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21ZM9 8h6m-6 4h6"/>',
  swap: '<path d="M3 7h17l-5-5M21 17H4l5 5"/>',
  gift: '<path d="M3 9h18v4H3ZM5 13v8h14v-8M12 9v12M12 9q-8 0-7-4T12 9q8 0 7-4T12 9"/>',
  sparkle: '<path d="M12 2q0 10 10 10-10 0-10 10 0-10-10-10 10 0 10-10Z"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M9 15h6"/>',
  headphones:
    '<path d="M3 16v-4a9 9 0 0 1 18 0v4"/><rect x="3" y="12" width="5" height="9" rx="2"/><rect x="16" y="12" width="5" height="9" rx="2"/>',
  skip: '<path fill="currentColor" stroke="none" d="M5 4a1.4 1.4 0 0 1 2-.4l10.2 7.3a1.38 1.38 0 0 1 0 2.2L7 20.4a1.4 1.4 0 0 1-2-.4Z"/><path d="M19.3 4.5v15" stroke-width="2.8"/>',
};
export function icon(name, size = 20) {
  return `<svg class="icon icon-${name}" viewBox="0 0 24 24" width="${size}" height="${size}" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[name] ?? ''}</svg>`;
}

export function action(name, label, cls = 'btn', opts = '') {
  return `<button type="button" class="${cls}" data-do="${name}" ${opts}>${label}</button>`;
}
export const tool = (name, symbol, title, cls = '', size = 20, opts = '') =>
  action(
    name,
    icon(symbol, size),
    'tool ' + cls,
    `aria-label="${esc(title)}" title="${esc(title)}" ${opts}`,
  );
export function songButton(r, { extra = '', wide = false, feature = '' } = {}) {
  if (!arrangement(r)?.album) return '';
  const name = feature ? 'Hear my ' + (feature === 'duet' ? 'duet' : 'part') : 'Full song';
  return action(
    'full-record',
    icon('play', 13) + name + ' <b>2:08</b>',
    wide ? 'song-link song-wide' : 'song-link',
    `aria-haspopup="dialog" aria-label="${name} · ${esc(r.title)}, 2 minutes 8 seconds" data-serial="${r.serial}" ${feature ? 'data-spotlight' : ''} ${extra}`,
  );
}
export function dollars(price, asset) {
  return (price / 1e8).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: asset === 2 ? 4 : 2,
    minimumFractionDigits: 2,
  });
}
export const portrait = (slot) =>
  `<span class="guest-face guest-${slot === 1 ? 1 : 2}" aria-hidden="true"></span>`;
export function avatar(slot, size = 28) {
  if (size >= 32)
    return `<span class="avatar" style="--diameter:${size}px" aria-hidden="true">${portrait(slot)}</span>`;
  const first = slot === 1;
  const base = first ? '#c4a1ff' : '#ffac75';
  const edge = first ? '#7559c1' : '#cb663f';
  const ink = '#21142e';
  return `<svg class="avatar" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="${edge}"/>
    <circle cx="24" cy="22" r="22" fill="${base}"/>
    <g transform="rotate(${first ? -13 : 13} 24 24)">
      <path d="M5 24C5 -1 43 -1 43 24" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>
      <path d="M6 21Q8 9 18 8" stroke="#fff5ea" opacity=".54" stroke-width="1.55" stroke-linecap="round"/>
      <circle cx="24" cy="25" r="16" fill="${base}"/>
      <path d="M13 17q4-6 12-5" stroke="#fff8e9" stroke-width="2.4" opacity=".68" stroke-linecap="round"/>
      <g stroke="${ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.55">
        ${first ? '<path d="M18 20v4m12-4v4M15 29q8 10 18 0"/>' : '<path d="M18 20v4m9-1q3-4 6-1M16 29q8 10 17 0"/>'}
      </g>
      <g fill="${ink}">
        <rect x="1.7" y="19" width="8.5" height="15.7" rx="3.6"/>
        <rect x="37.8" y="19" width="8.5" height="15.7" rx="3.6"/>
      </g>
      <path d="M5 23v6m38-6v6" stroke="${first ? '#ffe59b' : '#a5ffe1'}" stroke-width="2.3" stroke-linecap="round"/>
    </g></svg>`;
}
export function nameFor(state, id, actor) {
  if (id === actor) return 'You';
  if (id === state.operator) return 'Beat the Ask';
  if (!id) return 'Nobody';
  return 'Guest ' + clip(id, 3);
}
export function artSource(r, operator, small = false) {
  if (r.inlineArt?.startsWith('data:image/webp;base64,')) return r.inlineArt;
  const suffix = (isStock(r, operator) ? '' : '-plain') + (small ? '-sm' : '');
  return `/art/sleeve-${r.artwork}${suffix}.webp`;
}
const coverSize = (title) => Math.min(10, 136 / Math.max(10, title.length)) + 'cqi';
export function renameSleeve(cover, title) {
  const name = cover?.querySelector('.cover-label b');
  if (!name || name.textContent === title) return;
  name.textContent = title;
  name.style.setProperty('--fit', coverSize(title));
  cover.querySelector('img').alt = title + ' record sleeve';
}
export function sleeve(r, operator, { small = false, hi = false } = {}) {
  const custom = !isStock(r, operator);
  const src = artSource(r, operator, small);
  // On small displays the featured sleeve often fits in the 420 px
  // jacket already in the crate. Keep the original for prints and zoom.
  const sources =
    !small && src.startsWith('/art/')
      ? `srcset="${esc(artSource(r, operator, true))} 420w, ${esc(src)} 1280w" sizes="(max-width: 740px) 47vw, (max-width: 1600px) 32vw, 540px"`
      : '';
  const title = esc(r.title);
  return `<span class="cover art-${r.artwork}${custom ? ' user-art' : ''}" style="${skin(r.artwork)}">
    <img src="${esc(src)}" ${sources} alt="${title} record sleeve" width="420" height="420" draggable="false" ${hi ? 'fetchpriority="high"' : 'decoding="async"'}>
    ${custom ? `<span class="cover-label"><b style="--fit:${coverSize(r.title)}">${title}</b><span>BEAT THE ASK\u3000•\u3000${ASSETS[r.asset]} ／ BTA ${r.serial ? pad(r.serial) : 'NEW'}</span></span>` : ''}
  </span>`;
}

let discId = 0;
export function vinyl(r, onPlatter = false) {
  const edge = 'disc-edge-' + ++discId;
  return `<span class="${onPlatter ? 'pressing' : 'vinyl'}" aria-hidden="true"><span class="disc-ink">
    <svg viewBox="-100 -100 200 200" class="disc-print">
      <circle r="94" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <circle r="67" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <circle r="43" fill="none" stroke="currentColor" stroke-dasharray="1 3" stroke-width="2"/>
      <path id="${edge}" d="M0 -76 A76 76 0 1 1 -.001 -76Z" fill="none"/>
      <text font-size="13" fill="currentColor" font-family="Outfit,sans-serif" font-weight="800" letter-spacing="2">
        <textPath href="#${edge}" startOffset="2%">BEAT THE ASK · ${ASSETS[r.asset]}/USD · 120 BPM · STEREO · BTA ${pad(r.serial)} ·</textPath>
      </text>
      <g fill="currentColor" text-anchor="middle" font-weight="900">
        <text data-disc-side x="0" y="-22" font-size="34" font-family="Unbounded,sans-serif">A</text>
        <text x="0" y="43" font-size="14" font-family="Unbounded,sans-serif">${pad(r.serial)}</text>
      </g>
      <circle r="10" fill="#160f0e"/><circle r="7" fill="#080709" stroke-width="1" stroke="#fff9"/>
    </svg></span>${onPlatter ? '' : pickup(edge)}</span>`;
}
export const unit = `<span class="unit" title="Test credits">cr</span>`;
export const balanceOf = (room) => room.player?.balance ?? GIFT;
export const headlineSize = (title) => {
  const longest = Math.max(...title.split(' ').map((word) => word.length));
  const ideal = title.length > 15 ? Math.min(0.81, 16.4 / title.length) : 9.05 / title.length;
  return Math.max(0.65, Math.min(1, ideal, 10.4 / longest));
};
export function money(n) {
  return credits(n) + ' ' + unit;
}
export function recordInfo(r) {
  return `<span class="market-pair">${marketIcon(r.asset)}${ASSETS[r.asset]}/USD</span><i></i><span data-record-style>${soundStyle(r)}</span><i></i><span>120 BPM</span>`;
}

// The motion layers are projected from the same camera as the Cycles plate.
// The compact player has no pointer actions. Its transport lives beside it.
export function turntable(r, operator) {
  return `<div class="on-deck mini-deck">
    <div class="phono" aria-hidden="true">
      ${vinyl(r, true)}
      <span class="pickup"></span>
      <span class="fader" style="--level:.71"><span></span></span>
      <span class="phono-light"></span>
    </div>
    <div class="sleeve">${sleeve(r, operator, { hi: true })}</div>
  </div>`;
}
