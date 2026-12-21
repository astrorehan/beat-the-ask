import { noteName, pitch } from '../audio/score.js';
import { ASSETS, KEYS, pointsOf, strikeDelta, noteOrigins } from '../shared/rules.js';
import { marketIcon, pad, skin, excerpt } from './ui.js';
import { dataID } from './pieces.js';

// Four pitches, in low-to-high order. The same colour and shape pair is
// used in the price inspection view, the playable lanes and the export.
export const KEYSKIN = ['#75d6ff', '#d3a6ff', '#8cebb0', '#ffab79'];
export const FORMS = ['Circle', 'Diamond', 'Triangle', 'Square'];
export const shapePath = [
  'M12 2a10 10 0 1 1 0 20a10 10 0 0 1 0-20',
  'M10.2 1.8a2.5 2.5 0 0 1 3.6 0l8.4 8.4a2.5 2.5 0 0 1 0 3.6l-8.4 8.4a2.5 2.5 0 0 1-3.6 0l-8.4-8.4a2.5 2.5 0 0 1 0-3.6Z',
  'M10 3a2.35 2.35 0 0 1 4 0l9 15.5q1.3 2.7-2.2 2.7H3.2q-3.5 0-2.2-2.7Z',
  'M5 2h14a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3',
];
export function shape(lane, size = 16) {
  return `<svg aria-hidden="true" class="shape shape-${lane}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="${shapePath[lane]}"/></svg>`;
}
export const colorKey = (lane) =>
  `<span class="note-key" style="--key:${KEYSKIN[lane]}">${shape(lane, 13)}${KEYS[lane]}</span>`;
export const precise = (raw) => '$' + (raw / 1e8).toFixed(8);
export function trace(prices, { width = 640, height = 95, margin = 10 } = {}) {
  const min = Math.min(...prices),
    max = Math.max(...prices);
  return prices.map((v, i) => [
    margin + ((width - 2 * margin) * i) / Math.max(prices.length - 1, 1),
    +(
      max === min ? height / 2 : height - margin - ((height - 2 * margin) * (v - min)) / (max - min)
    ).toFixed(1),
  ]);
}
export const tracePath = (points) => 'M' + points.map(([x, y]) => x.toFixed(1) + ' ' + y).join(' L');

export function marketPlot(prices, lanes, { active = null, showLanes = true } = {}) {
  const values = trace(prices);
  if (!values.length) return '';
  const path = tracePath(values);
  const last = values.at(-1),
    h = showLanes ? 184 : 95;
  return `<svg class="tape" viewBox="0 0 640 ${h}" preserveAspectRatio="none" aria-hidden="true">
    ${[1, 3].map((i) => `<rect x="${160 * i}" width="160" height="${h}" rx="6" fill="#ffffff07"/>`).join('')}
    ${[0, 1, 2, 3].map((i) => `<path d="M${160 * i} 0V${h}" stroke="#ffffff21" stroke-dasharray="4 5"/>`).join('')}
    <path d="M0 48H640" stroke="#ffffff13"/>
    <path d="${path}L${last[0]} 92H10Z" fill="currentColor" opacity=".07"/>
    <path d="${path}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    ${values.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === active ? 6 : 3.6}" fill="currentColor"/>`).join('')}
    ${
      showLanes
        ? `<path stroke="#ffffff19" d="M0 98H640M0 119H640M0 140H640M0 161H640M0 182H640"/>
        ${lanes.map((lane, i) => `<path d="${shapePath[lane]}" fill="${KEYSKIN[lane]}" transform="translate(${20 * i + 3} ${164 - 21 * lane}) scale(.598)"/>`).join('')}`
        : ''
    }
  </svg>`;
}
export function sampleText(r, index) {
  const lane = r.lanes[index],
    price = r.prices[index];
  return `<span>Note <b>${pad(index + 1, 2)}</b> / 32</span>
    <strong class="sample-price">${precise(price)}</strong>${colorKey(lane)}`;
}
export function marketMap(r) {
  const label = ASSETS[r.asset] + '/USD';
  return `<section class="market-map" style="${skin(r.artwork)}" ${dataID(r)}>
    <div class="row-between"><span class="market-pair">${marketIcon(r.asset)}${label}</span>
    <span>${r.source === 2 ? 'Live press' : 'Archive press'} · ${excerpt(r.firstMs)}</span></div>
    <div class="interactive-tape">
      ${marketPlot(r.prices, r.lanes)}
      <i class="tape-cursor" style="--note:0"></i>
      <input type="range" id="sample" min="0" max="31" value="0" step="1" aria-label="Scrub through the market notes" aria-valuetext="Note 1, ${precise(r.prices[0])}, ${KEYS[r.lanes[0]]}">
    </div>
    <div class="sample-text">${sampleText(r, 0)}</div>
    ${priceNotes(r)}
   </section>`;
}
export function followNote(root, r, index) {
  const node = root.querySelector('.market-map');
  if (!node || Number(node.dataset.serial) !== r.serial) return;
  node.querySelector('.tape-cursor').style.setProperty('--note', index);
  const slider = node.querySelector('input');
  slider.value = index;
  slider.setAttribute(
    'aria-valuetext',
    `Note ${index + 1}, ${precise(r.prices[index])}, ${KEYS[r.lanes[index]]}`,
  );
  node.querySelector('.sample-text').innerHTML = sampleText(r, index);
  explainPrice(node, r, index);
}

export function gradeStrip(notes, lanes) {
  return `<div class="grade-strip" role="img" aria-label="${notes.map((n) => ['Miss', 'Good', 'Perfect'][pointsOf(n)]).join(', ')}">${notes
    .map((n, i) => {
      const delta = strikeDelta(n),
        points = pointsOf(n);
      return `<i style="--key:${KEYSKIN[lanes[i]]}" data-grade="${points}" title="${pad(i + 1, 2)} · ${KEYS[lanes[i]]} · ${points ? (points === 2 ? 'Perfect' : 'Good') + ' ' + (delta > 0 ? '+' : '') + delta + ' ms' : 'Miss'}"></i>`;
    })
    .join('')}</div>`;
}

// Each pill is a price in this eight-beat group, ordered lowest first.
// Keep the same buttons while the slider or playhead moves, so keyboard
// focus never disappears when the music crosses a group boundary.
const origins = new WeakMap();
function pricesFor(r) {
  if (!origins.has(r.prices)) origins.set(r.prices, noteOrigins(r.prices));
  return origins.get(r.prices);
}
function why(r, step) {
  const { lane, original, rank, tied, swaps } = step;
  const tone = noteName(pitch(r.asset, step.index, lane));
  const tie = tied
    ? ' Tied prices use a fixed order. These beats rank ' +
      ordered(r, step.index)
        .filter((entry) => r.prices[entry.index] === r.prices[step.index])
        .map((entry) => entry.index + 1)
        .join(' → ') +
      '.'
    : '';
  const shift = swaps.length
    ? ' It swaps with beat ' +
      swaps.map((n) => n + 1).join(' and ') +
      ' to avoid three consecutive keys of the same kind.'
    : '';
  const note = swaps.length
    ? '. Play ' + KEYS[lane] + ' (' + tone + ') instead.'
    : ' (' + tone + ').';
  return 'Rank ' + rank + ' of 8 maps to ' + KEYS[original] + note + shift + tie;
}
function rankLabel(r, step) {
  const { index, rank, lane } = step;
  return (
    'Rank ' +
    rank +
    ', beat ' +
    (index + 1) +
    ', ' +
    precise(r.prices[index]) +
    ', ' +
    KEYS[lane] +
    ', ' +
    noteName(pitch(r.asset, index, lane))
  );
}
function ordered(r, index) {
  const from = index - (index % 8);
  return pricesFor(r)
    .slice(from, from + 8)
    .sort((a, b) => a.rank - b.rank);
}
function rankCell(r, step) {
  return '<small>' + pad(step.index + 1, 2) + '</small>' + colorKey(step.lane);
}
export function priceNotes(r) {
  return `<details class="price-notes" data-block="0">
    <summary>Why this key? <span data-ranking>${KEYS[r.lanes[0]]} · ${noteName(pitch(r.asset, 0, r.lanes[0]))}</span></summary>
    <div class="rank-header"><span>Low</span><b data-range>Beats 01–08 by price</b><span>High</span></div>
    <div class="rank-keys" role="group" aria-label="Audition notes in ascending price order">
      ${ordered(r, 0)
        .map(
          (step) =>
            `<button type="button" data-beat-key="${step.index}" aria-pressed="${!step.index}" aria-label="${rankLabel(r, step)}" title="${rankLabel(r, step)}">${rankCell(r, step)}</button>`,
        )
        .join('')}
    </div>
    <p data-explain-key>${why(r, pricesFor(r)[0])}</p>
    <div class="rank-controls">
      <button type="button" data-near="-1" aria-label="Previous market note">←</button>
      <button type="button" data-near="0">Hear note <span data-hear-key>01</span></button>
      <button type="button" data-near="1" aria-label="Next market note">→</button>
    </div>
  </details>`;
}
export function explainPrice(root, r, index) {
  const info = root.querySelector('.price-notes');
  if (!info) return;
  const step = pricesFor(r)[index];
  const from = index - (index % 8);
  const group = Math.floor(index / 8);
  const changed = Number(info.dataset.block) !== group;
  const keys = info.querySelectorAll('[data-beat-key]');
  if (changed) {
    info.dataset.block = group;
    info.querySelector('[data-range]').textContent =
      'Beats ' + pad(from + 1, 2) + '–' + pad(from + 8, 2) + ' by price';
    for (const [i, entry] of ordered(r, index).entries()) {
      const button = keys[i];
      button.dataset.beatKey = entry.index;
      button.innerHTML = rankCell(r, entry);
      const label = rankLabel(r, entry);
      button.title = label;
      button.setAttribute('aria-label', label);
    }
  }
  for (const button of keys)
    button.setAttribute('aria-pressed', String(Number(button.dataset.beatKey) === index));
  info.querySelector('[data-ranking]').textContent =
    KEYS[step.lane] + ' · ' + noteName(pitch(r.asset, index, step.lane));
  info.querySelector('[data-explain-key]').textContent = why(r, step);
  info.querySelector('[data-hear-key]').textContent = pad(index + 1, 2);
}
export function bindPriceNotes(root, signal) {
  root.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest('.price-notes button');
      if (!button) return;
      const slider = button.closest('.market-map,.copy-score')?.querySelector('input[type=range]');
      if (!slider) return;
      const { beatKey, near } = button.dataset;
      slider.valueAsNumber =
        beatKey !== undefined ? +beatKey : (slider.valueAsNumber + 32 + Number(near)) % 32;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    },
    { signal },
  );
}
