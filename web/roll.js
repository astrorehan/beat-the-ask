import { BEAT } from '../shared/rules.js';
import { KEYSKIN } from './market.js';
import { hasAttempt } from './take.js';
import { LEAD_IN, clamp, geometry, laneX, laneScale, noteHeight } from './perspective.js';
import { gradient, path, paintTrack, segment, strip, streak } from './track-paint.js';
import { blit, makeCaps, loadTops } from './note-caps.js';
import { burst, impact } from './impact.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function scaleCanvas(canvas, v, dpr) {
  canvas.width = Math.round(v.width * dpr);
  canvas.height = Math.round(v.height * dpr);
  const c = canvas.getContext('2d', { alpha: true });
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return c;
}

// The visible track is a static plate plus a small transparent canvas.
// Notes are positioned by the audio clock, effects by the time since input.
export class Roll {
  constructor(canvas, prefs) {
    this.canvas = canvas;
    this.base = canvas.parentElement.querySelector('.track-bed');
    this.prefs = prefs;
    this.lit = Array(4).fill(-1000);
    this.flashes = [];
    this.lastIdle = -Infinity;
    this.pulse = -Infinity;
    this.combo = 0;
    this.resize();
    this.observer = new ResizeObserver(() => {
      this.resize();
      this.measureDemo();
      this.redraw?.();
    });
    this.observer.observe(canvas);
    loadTops(canvas.closest('.instrument')).then((atlas) => {
      if (!atlas || this.closed || !canvas.isConnected) return;
      this.atlas = atlas;
      if (this.context) {
        this.sprites = makeCaps(this, this.dpr, atlas);
        this.lastIdle = -Infinity;
        this.redraw?.();
      }
    });
  }
  get quiet() {
    return this.lite || this.prefs.reduce || reduced.matches;
  }
  // Measure after layout changes only. The example shape never slides under
  // the instructions, even when practice advice wraps to another line.
  setDemo(card) {
    this.lastIdle = -Infinity;
    if (this.card) this.observer.unobserve(this.card);
    this.card = card;
    if (card) {
      this.observer.observe(card);
      this.measureDemo();
    }
  }
  measureDemo() {
    if (!this.card) return;
    const remaining =
      this.mark - this.card.offsetTop - this.card.offsetHeight - this.thickness * 0.58 - 8;
    this.demoDistance = clamp(remaining, 0, Math.min(this.mark * 0.19, 94));
  }
  lighten() {
    if (this.lite) return;
    this.lite = true;
    this.flashes.length = 0;
    this.canvas.closest('.game-screen')?.classList.add('light-graphics');
    // Leave the detailed static track untouched. Only the moving layer
    // needs fewer pixels, without changing CSS geometry or hit targets.
    if (this.context) this.context = scaleCanvas(this.canvas, this, Math.min(1, this.dpr * 0.75));
  }
  resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.width === width && this.height === height && this.dpr === dpr) return;
    const v = geometry(width, height);
    this.lastIdle = -Infinity;
    Object.assign(this, v, { dpr });
    this.context = scaleCanvas(this.canvas, v, this.lite ? Math.min(1, dpr * 0.75) : dpr);
    paintTrack(scaleCanvas(this.base, v, dpr), v);
    this.canvas.parentElement.style.setProperty('--strike', this.mark + 'px');
    this.canvas.closest('.instrument')?.style.setProperty('--track-edge', this.rail + 'px');
    this.sprites = makeCaps(v, dpr, this.atlas);
    const { mark: y, thickness: h } = this;
    const g = (start, end, stops) => gradient(this.context, 0, start, 0, end, stops);
    this.band = g(y - h * 0.84, y + h * 0.84, [
      '#ffd47900',
      [0.37, '#ffdaad1a'],
      [0.5, '#fff9da55'],
      [0.65, '#ffd89217'],
      [1, '#ffde7800'],
    ]);
    this.wash = KEYSKIN.map((tone) =>
      g(y - Math.min(y * 0.93, this.laneWidth * 3), y + h * 0.4, [
        tone + '00',
        tone + '26',
        tone + '55',
        tone + 'ce',
      ]),
    );
  }
  close() {
    this.closed = true;
    this.observer.disconnect();
    this.flashes.length = 0;
    this.redraw = null;
  }
  illuminate(lane, now = performance.now()) {
    this.lit[lane] = now;
    this.lastIdle = -Infinity;
  }
  burst(lane, grade, now = performance.now(), combo = 0) {
    this.combo = grade ? combo : 0;
    if (this.quiet) return;
    if (grade && combo >= 8 && combo % 8 === 0) this.pulse = now;
    this.flashes.push(burst(lane, grade, now, combo));
    if (this.flashes.length > 5) this.flashes.shift();
  }
  guides(elapsed, now, ready, quiet) {
    const c = this.context,
      { mark: y, rail: r, scale: s, height: h } = this;
    if (!ready) {
      // A line for each half beat. Downbeats have a wider tick at each rail.
      const half = BEAT / 2;
      const first = Math.ceil(elapsed / half);
      for (let n = first; n <= first + 8; n++) {
        if (this.lite && n % 2) continue;
        const yy = noteHeight(this, n * half - elapsed);
        if (yy <= 0 || yy > y) continue;
        const bar = n % 8 === 0,
          beat = n % 2 === 0;
        const x = laneX(this, -0.5, yy);
        const color = bar ? '#e9d9e74d' : beat ? '#e6dfff28' : '#d2cdf810';
        segment(c, x, yy, this.width - x, yy, color, bar ? 1.52 * s : 1);
        if (beat) {
          const length = r * laneScale(this, yy) * (bar ? 0.85 : 0.52);
          const k = bar ? '#ffda84' : '#e6dcffa8';
          segment(c, x - length, yy, x + 2 * s, yy, k, (bar ? 3.6 : 2) * s);
          segment(c, this.width - x - 2 * s, yy, this.width - x + length, yy, k, (bar ? 3.6 : 2) * s);
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      const light = clamp(1 - (now - this.lit[i]) / 310);
      if (light > 0 && !this.lite) {
        c.globalAlpha = quiet ? light * 0.33 : light ** 1.56;
        strip(c, this, i - 0.484, i + 0.484, 0, y, this.wash[i]);
        c.globalAlpha *= 0.32;
        strip(c, this, i - 0.484, i + 0.484, y, h, this.wash[i]);
        c.globalAlpha = 1;
      }
      blit(c, this.sprites[i].target, laneX(this, i, y), y);
    }
  }
  line(elapsed, ready, quiet) {
    const { width: w, mark: y, context: c, thickness: h, scale: s, rail: r } = this;
    const distance = Math.abs(elapsed - Math.round(elapsed / BEAT) * BEAT);
    const hit = ready || quiet ? 0 : clamp(1 - distance / 130);
    c.fillStyle = this.band;
    c.fillRect(r, y - h * 0.84, w - 2 * r, h * 1.68);
    const line = clamp(h * 0.073, 1.75, 3.3) + hit * 0.9;
    c.fillStyle = '#090711ad';
    c.fillRect(r, y + line / 2, w - r * 2, 1.6 * s);
    c.fillStyle = '#fffdef';
    c.fillRect(r * 0.58, y - line * 0.5, w - r * 1.16, line);
    const a = Math.max(6, 10.5 * s);
    for (const direction of [-1, 1]) {
      c.save();
      c.translate(direction > 0 ? 0 : w, y);
      c.scale(direction, 1);
      path(c, [
        [2, -a],
        [a * 1.66, 0],
        [2, a],
      ]);
      c.strokeStyle = '#351e19';
      c.lineWidth = 4 * s;
      c.stroke();
      c.fillStyle = '#ffbd58';
      c.fill();
      path(c, [
        [3, -a * 0.78],
        [a * 1.42, 0],
        [3, a * 0.78],
      ]);
      c.fillStyle = '#fffae2';
      c.fill();
      c.restore();
    }
  }
  trail(lane, y, k) {
    const { context: c, mark: m, scale: s } = this;
    const height = Math.min(this.thickness * 2.4, m * 0.19);
    const top = y - height,
      bottom = y - this.thickness * k * 0.33;
    if (bottom < 0) return;
    const tone = KEYSKIN[lane];
    strip(
      c,
      this,
      lane - 0.345,
      lane + 0.345,
      top,
      bottom,
      gradient(c, 0, top, 0, bottom, [tone + '00', tone + '0b', tone + '26', tone + '6a']),
    );
    const light = gradient(c, 0, top, 0, bottom, [tone + '00', tone + '33', tone + 'a6']);
    for (const side of [-1, 1]) {
      const x = lane + side * 0.345;
      segment(c, laneX(this, x, top), top, laneX(this, x, bottom), bottom, light, s * 1.42 * k);
      const xx = lane + side * (0.22 + 0.04 * Math.sin(y * 0.04));
      segment(
        c,
        laneX(this, xx, top),
        top + height * 0.27,
        laneX(this, xx, bottom),
        bottom,
        light,
        s * k,
      );
    }
  }
  note(lane, y, alpha = 1, held = false, quiet = false) {
    const { thickness: h, context: c } = this;
    if (y < -h || y > this.height + h) return;
    const k = laneScale(this, y),
      x = laneX(this, lane, y);
    c.globalAlpha = clamp(alpha);
    if (!held && !quiet) this.trail(lane, y, k);
    blit(c, this.sprites[lane].note, x, y, k);
    c.globalAlpha = 1;
  }
  effects(now) {
    if (!this.flashes.length) return;
    this.flashes = this.flashes.filter((f) => now - f.at < f.life);
    for (const flash of this.flashes) impact(this.context, this, flash, now);
  }
  draw(record, elapsed, take = null, { ready = false, now = performance.now() } = {}) {
    if (!this.context) return;
    const quiet = this.quiet;
    if (ready) {
      // No need to repaint a stationary practice cue every display frame.
      const lastLight = Math.max(...this.lit);
      if (this.idleQuiet === quiet && now >= this.lastIdle) {
        if (quiet && this.lastIdle - lastLight >= 310) return;
        if (now - this.lastIdle < 30) return;
      }
      this.lastIdle = now;
      this.idleQuiet = quiet;
    } else this.lastIdle = -Infinity;
    this.context.clearRect(0, 0, this.width, this.height);
    this.guides(elapsed, now, ready, quiet);
    if (!ready && !this.lite)
      streak(this.context, this, this.combo, quiet ? -1 : (now - this.pulse) / 670);
    this.line(elapsed, ready, quiet);
    if (ready) {
      const lane = record.lanes[0];
      const distance = this.demoDistance ?? 0;
      const still = quiet || distance < 14;
      const phase = still ? 1 : (now % 1700) / 1700;
      const fade = phase < 0.12 ? phase / 0.12 : phase > 0.88 ? (1 - phase) / 0.12 : 1;
      this.note(
        lane,
        this.mark - distance * (1 - Math.min(1, phase * 1.31)),
        still ? 1 : fade,
        true,
        quiet,
      );
    } else {
      const upper = Math.min(take.count - 1, Math.ceil((elapsed + LEAD_IN) / BEAT) + 1);
      const lower = Math.max(0, Math.floor((elapsed - 400) / BEAT));
      for (let i = upper; i >= lower; i--) {
        if (take.shown.has(i) || hasAttempt(take.run, i)) continue;
        const delta = i * BEAT - elapsed;
        if (delta < -246) continue;
        const y = noteHeight(this, delta);
        const fade =
          delta < -90
            ? Math.max(0.1, 1 - (-delta - 90) / 157)
            : clamp((y + this.thickness * 0.35) / (this.thickness * 1.36), 0.12, 1);
        this.note(record.lanes[i], y, fade, take.pending.has(i), quiet);
      }
    }
    if (!quiet) this.effects(now);
  }
}
