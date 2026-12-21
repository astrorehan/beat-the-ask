import { BEAT } from '../shared/rules.js';
import { answer, noteName } from '../audio/score.js';
import { KEYSKIN } from './market.js';
import { icon } from './ui.js';

// A recorded player answers between the falling notes. Use the same
// sub-beat offsets as the audio, keeping the four playable lanes clear.
export function responsePart(record, notes, second = true) {
  if (!notes) return [];
  return notes.map((code, i) => {
    const event = answer(record.asset, i, record.lanes[i], code, second);
    return event ? { ...event, name: noteName(event.midi), color: KEYSKIN[record.lanes[i]] } : null;
  });
}
// Return the position on the miniature score, including silent beats. It
// only advances at the actual reply time, not at the main beat.
export function responseAt(events, elapsed, second = true) {
  if (!events.length || elapsed < 0) return -1;
  const n = Math.min(events.length - 1, Math.floor(elapsed / BEAT));
  const at = events[n]?.time ?? n * BEAT + (second ? 375 : 250);
  return elapsed < at ? n - 1 : n;
}

export class Harmony {
  constructor(board, notes, label) {
    this.part = responsePart(board.record, notes);
    this.index = -1;
    const bottom = board.$('.record-cue');
    bottom.classList.add('duet-cue');
    const bars = this.part.map(
      (e) => `<i${e ? ' style="--tone:' + e.color + ';--grade:' + e.grade + '"' : ''}></i>`,
    );
    bottom.innerHTML = `<span>${icon('headphones', 17)} ${label}</span>
          <span class="duet-notes" aria-hidden="true">${bars.join('')}</span>
          <b class="duet-pitch">–</b>`;
    this.bars = Array.from(bottom.querySelectorAll('i'));
    this.pitch = bottom.querySelector('.duet-pitch');
    this.mobile = board.$('.stage-record-info [data-record-style]');
    this.mobile.classList.add('with-reply');
    this.mobile.innerHTML = `${icon('headphones', 15)} ${label} <b aria-hidden="true">–</b>`;
    this.tone = this.mobile.querySelector('b');
  }
  update(elapsed) {
    const n = responseAt(this.part, elapsed);
    if (n === this.index) return;
    this.bars[this.index]?.classList.remove('playing');
    this.index = n;
    this.bars[n]?.classList.add('playing');
    const event = this.part[n];
    for (const node of [this.pitch, this.tone]) {
      node.textContent = event?.name ?? '–';
      node.style.color = event?.color ?? '';
    }
  }
}
