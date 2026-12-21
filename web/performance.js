// Keep measurements local and separate from grading. An event timestamp
// estimates main-thread queueing, not physical key or Bluetooth latency.
export class FrameBudget {
  constructor() {
    this.previous = null;
    this.samples = 0;
    this.slow = 0;
    this.lite = false;
    this.inputs = [];
    this.drift = [];
  }
  frame(now) {
    const dt = this.previous === null ? 0 : now - this.previous;
    this.previous = now;
    if (this.lite || dt <= 0 || dt > 750) return false;
    this.samples++;
    if (dt > 36) this.slow++;
    if (this.samples < 12) return false;
    this.lite = this.slow >= 5;
    this.samples = this.slow = 0;
    return this.lite;
  }
  input(stamp, now) {
    if (stamp > 0 && now >= stamp && now - stamp < 5000 && this.inputs.length < 64)
      this.inputs.push(now - stamp);
  }
  report() {
    const ms = (arr) => (arr.length ? Math.round(Math.max(...arr)) : null);
    return { lite: this.lite, queue: ms(this.inputs), audio: ms(this.drift) };
  }
}
let last;
export function recordTiming(budget) {
  last = budget.report();
}
export function diagnosticPanel() {
  if (!last) return '';
  const label = (n) => (n === null ? '—' : n + ' ms');
  return `<div class="plate"><b>Last turn · ${last.lite ? 'Light graphics' : 'Full graphics'}</b>
 <p class="hint">Peak input queue ${label(last.queue)} · Peak audio drift ${label(last.audio)}. Browser estimates only. Graphics adapt automatically. Timing rules stay the same.</p></div>`;
}
