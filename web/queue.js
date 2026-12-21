import { soundData } from '../audio/score.js';
import { icon } from './ui.js';

export const defaultSide = (r) => (r.assist?.points ? 'assist' : r.lead?.points ? 'b' : 'a');

// A listening queue is a snapshot of the visible crate. It deliberately
// knows nothing about orders, signatures or the customer's active listing.
export class CrateMix {
  constructor(records, serial) {
    const start = Math.max(
      0,
      records.findIndex((r) => r.serial === serial),
    );
    this.items = [...records.slice(start), ...records.slice(0, start)];
    this.index = 0;
  }
  get current() {
    return this.items[this.index];
  }
  get label() {
    return `${this.index + 1} / ${this.items.length}`;
  }
  step(delta) {
    this.cancel();
    this.index = (this.index + this.items.length + delta) % this.items.length;
    return this.current;
  }
  cancel() {
    this.upcoming?.part?.stop();
    this.upcoming = null;
  }
  // Only one extra take is prepared. Schedule it against Web Audio's
  // clock so a long paint or busy tab won't add silence between records.
  async prime(deck, part, onend) {
    this.cancel();
    if (part.loop || this.index + 1 >= this.items.length) return;
    const record = this.items[this.index + 1];
    const side = defaultSide(record);
    const candidate = { record, side };
    this.upcoming = candidate;
    try {
      const pcm = await deck.cache.get(soundData(record, side));
      if (this.upcoming !== candidate || part.stopped) return;
      candidate.pcm = pcm;
      const at = part.origin + part.length;
      if (deck.clock >= at) return;
      candidate.part = deck.part(pcm, {
        at,
        fade: 0.008,
        onend: () => onend(candidate.part),
      });
    } catch {
      // If preparation failed, normal playback can try again on the boundary.
    }
  }
  advance() {
    const next = this.upcoming;
    if (!next) return;
    this.upcoming = null;
    this.index++;
    return next;
  }
}

export function crateTransport(mix, playing, loading) {
  const button = document.querySelector('[data-do="play-crate"]');
  if (!button) return;
  const pending = !!mix && loading;
  const active = !!mix && playing;
  const state = pending ? 'pending' : active ? 'pause' : mix ? 'resume' : 'play';
  if (state === button.dataset.state) return;
  button.dataset.state = state;
  const label = pending ? 'Cancel' : active ? 'Pause' : mix ? 'Resume' : 'Play all';
  const title = (mix ? label : 'Play all records in') + ' the crate';
  button.title = title;
  button.setAttribute('aria-label', title);
  button.innerHTML =
    (pending ? '<span class="loader"></span>' : icon(active ? 'pause' : 'play', 15)) +
    '<span>' +
    label +
    '</span>';
}
