import { controlForKey } from './take.js';
import { geometry, laneAt } from './perspective.js';

// Keyboard, accessible activation, touch pads and direct lane taps use one
// dispatch path in the shop and in exported, offline records.
export class PadInput {
  constructor(stage, enabled, strike, signal) {
    const held = (this.held = new Set());
    window.addEventListener('blur', () => held.clear(), { signal });
    document.addEventListener('keyup', (e) => held.delete(e.code || e.key), { signal });
    document.addEventListener(
      'keydown',
      (e) => {
        if (!enabled()) return;
        const lane = controlForKey(e);
        if (lane < 0) return;
        e.preventDefault();
        const id = e.code || e.key;
        if (e.repeat || held.has(id)) return;
        held.add(id);
        strike(lane, e.timeStamp);
      },
      { signal },
    );
    stage.addEventListener(
      'click',
      (e) => {
        if (e.detail !== 0 || !enabled()) return;
        const button = e.target.closest('[data-pad]');
        if (button && !button.disabled) strike(Number(button.dataset.pad), e.timeStamp);
      },
      { signal },
    );
    stage.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 || !enabled()) return;
        const button = e.target.closest('[data-pad]');
        if (button && !button.disabled) {
          e.preventDefault();
          strike(Number(button.dataset.pad), e.timeStamp);
          return;
        }
        if (e.target.id === 'notes') {
          e.preventDefault();
          const rect = e.target.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const view = geometry(rect.width, rect.height);
          strike(laneAt(view, e.clientX - rect.left, e.clientY - rect.top), e.timeStamp);
        }
      },
      { signal },
    );
  }
  clear() {
    this.held.clear();
  }
}
