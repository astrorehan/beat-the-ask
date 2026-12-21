import { ASSETS, KEYS } from '../shared/rules.js';
import { noteName, pitch } from '../audio/score.js';
import { action, dollars, icon, marketIcon } from './ui.js';
import { KEYSKIN, shape, trace, tracePath } from './market.js';

// A recording always has 32 prices. Put each point in the middle of its
// half-second slot, so seeking anywhere in a slot gives the same note.
export function priceTape(r) {
  const points = trace(r.prices, { width: 640, height: 72, margin: 10 });
  const path = tracePath(points);
  return `<div class="price-tape" aria-hidden="true">
     <svg viewBox="0 0 640 72" preserveAspectRatio="none">
       <path d="${path}V72H10Z" fill="currentColor" opacity=".12"/>
       <path d="${path}" fill="none" stroke="currentColor" stroke-width="1.65" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
     </svg>
     ${points.map(([, y], i) => `<i style="--y:${((y / 72) * 100).toFixed(1)}%;--key:${KEYSKIN[r.lanes[i]]}"></i>`).join('')}
   </div>`;
}
export function priceControls(r, show) {
  if (!r.serial) return '';
  const title = show ? 'Return to waveform' : 'Show recorded prices and notes';
  return (
    (show
      ? `<span class="price-note" aria-hidden="true">
     <span>${marketIcon(r.asset, 14)}<b data-quote></b></span>
     <span data-tone></span>
   </span>`
      : '') +
    action(
      'preview-prices',
      icon('chart', 17) + '<span>Prices</span>',
      'map-toggle',
      `aria-label="Prices and notes" aria-pressed="${show}" title="${title}"`,
    )
  );
}
export function followPrice(root, r, index) {
  const lane = r.lanes[index];
  const usd = dollars(r.prices[index], r.asset);
  const note = noteName(pitch(r.asset, index, lane));
  const slots = root.querySelectorAll('.price-tape i');
  root.querySelector('.price-tape .current')?.classList.remove('current');
  slots[index].classList.add('current');
  root.querySelector('[data-quote]').textContent = usd;
  const tone = root.querySelector('[data-tone]');
  tone.style.setProperty('--key', KEYSKIN[lane]);
  tone.innerHTML = shape(lane, 13) + KEYS[lane] + ' <span>' + note + '</span>';
  return `${ASSETS[r.asset]} ${usd}, key ${KEYS[lane]}, ${note}`;
}
