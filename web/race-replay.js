import { credits, KEYS, pointsOf } from '../shared/rules.js';
import { icon, pad, tool } from './ui.js';
import { shape, KEYSKIN } from './market.js';
import { priceTrail } from './sale.js';

// Both offers use the same starting terms, including the original assist.
// Index zero is the shared start. Index n is the price after the nth note.
export function offerHistory(story, race, notes) {
  const mine = priceTrail({ ...story, notes });
  return mine.map(({ amount }, i) => ({
    you: amount,
    rival: race.prices[i],
    grade: i === 0 ? null : pointsOf(notes[i - 1]),
  }));
}

const price = (value) => credits(value) + ' cr';
const grades = ['Miss', 'Good', 'Perfect'];
function plotOffers(history) {
  const start = history[0].you;
  const lower = Math.min(history.at(-1).you, history.at(-1).rival);
  const level = (n) => +(8 + (84 * (start - n)) / Math.max(1, start - lower)).toFixed(2);
  const path = (key) => 'M' + history.map((e, i) => i * 20 + ' ' + level(e[key])).join(' L');
  const you = path('you'),
    rival = path('rival');
  const svg = `<svg viewBox="0 0 640 100" preserveAspectRatio="none" aria-hidden="true">
     <path d="M0 8H640M0 50H640M0 92H640M160 0V100M320 0V100M480 0V100" fill="none" stroke="#fff2" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>
     <path d="${you}V100H0Z" fill="var(--you)" opacity=".09"/>
     <path d="${you}" fill="none" stroke="var(--you)" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
     <path d="${rival}" fill="none" stroke="var(--rival)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-dasharray="6 4"/>
   </svg>`;
  return { svg, level };
}

export class RaceReplay {
  constructor(root, story, race, notes, seek) {
    this.rows = offerHistory(story, race, notes);
    this.lanes = race.base.lanes;
    this.against = race.rival ? 'Friend' : 'Buyer';
    const { svg, level } = plotOffers(this.rows);
    this.level = level;
    root.insertAdjacentHTML(
      'beforeend',
      `<section class="race-replay" aria-label="Your race replay">
      <div class="review-transport">
        ${tool('race-audio', 'play', 'Play your race', 'review-toggle', 18)}
        <div><b>Beat <span data-review-beat></span><small> / 32</small></b>
          <div class="review-hit" aria-hidden="true"><span></span><strong></strong></div>
        </div>
      </div>
      <div class="offer-plot">
        ${svg}
        <i class="review-guide" aria-hidden="true"></i>
        <input type="range" min="1" max="32" value="32" step="1" aria-label="Compare offers by beat and seek in your take">
      </div>
      <div class="review-prices" aria-hidden="true">
        <span>You <b data-your-price></b></span>
        <span>${this.against} <b data-their-price></b></span>
      </div>
    </section>`,
    );
    const $ = (s) => root.querySelector(s);
    this.toggle = $('.review-toggle');
    this.track = $('.offer-plot');
    this.range = $('.offer-plot input');
    this.beat = $('[data-review-beat]');
    this.yours = $('[data-your-price]');
    this.theirs = $('[data-their-price]');
    this.key = $('.review-hit span');
    this.grade = $('.review-hit strong');
    this.range.addEventListener('input', () => seek(this.range.valueAsNumber));
    this.show(32);
  }
  playback(playing, busy) {
    const caption = busy ? 'Cancel race playback' : playing ? 'Pause your race' : 'Play your race';
    if (this.toggle.title === caption) return;
    this.toggle.title = caption;
    this.toggle.setAttribute('aria-label', caption);
    this.toggle.innerHTML = busy
      ? '<span class="loader"></span>'
      : icon(playing ? 'pause' : 'play', 18);
  }
  show(i) {
    if (i === this.current) return;
    this.current = i;
    const { you, rival, grade } = this.rows[i];
    const lane = this.lanes[i - 1];
    this.beat.textContent = pad(i, 2);
    this.track.style.setProperty('--marker', (i / 32) * 100 + '%');
    this.track.style.setProperty('--your-y', this.level(you) + '%');
    this.track.style.setProperty('--their-y', this.level(rival) + '%');
    this.key.style.setProperty('--key', KEYSKIN[lane]);
    this.key.innerHTML = shape(lane, 14) + KEYS[lane];
    this.grade.textContent = grades[grade];
    this.yours.textContent = price(you);
    this.theirs.textContent = price(rival);
    this.range.value = i;
    this.range.setAttribute(
      'aria-valuetext',
      `Beat ${i} of 32, ${KEYS[lane]} ${grades[grade]}. You ${price(you)}, ${this.against} ${price(rival)}`,
    );
  }
}
