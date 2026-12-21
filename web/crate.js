import { ASSETS } from '../shared/rules.js';
import { crateRecords } from './store.js';
import { wireDeck, reflectFader } from './turntable.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const fine = matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (n) => Math.min(1, Math.max(-1, n));
const focusWithoutScroll = (el) => el?.focus({ preventScroll: true });

// Navigation is a local selection. Neither a swipe nor an Enter press
// can spend credits. Enter only opens the same warm-up as the play button.
export class Catalog {
  constructor({ room, main, prefs, choose, refresh, enabled }) {
    Object.assign(this, { room, main, prefs, choose, refresh, enabled });
    this.filter = 'all';
    this.expanded = false;
    window.addEventListener('resize', this.updatePager, { passive: true });
    document.addEventListener('keydown', this.key);
  }
  get quiet() {
    return this.prefs.reduce || reduce.matches;
  }
  get records() {
    return crateRecords(this.room.state.records, this.filter);
  }
  get current() {
    return Number(this.main.querySelector('.hero')?.dataset.id);
  }
  get motion() {
    return this.quiet ? 'instant' : 'smooth';
  }
  mount(offset, oldSelection) {
    this.rail = this.main.querySelector('.rail');
    this.art = this.main.querySelector('.hero-art');
    if (!this.art) return;
    if (this.rail) {
      this.rail.scrollLeft = offset;
      this.rail.addEventListener('scroll', this.updatePager, { passive: true });
    }
    this.updatePager();
    if (this.current !== oldSelection) {
      this.revealSelection(false);
      if (oldSelection && !this.quiet) {
        this.art.closest('.hero').classList.add('changed-record');
      }
    }
    const art = this.art;
    wireDeck(art, { cycle: (delta) => this.cycle(delta, 'main'), enabled: this.enabled });
    reflectFader(art, this.prefs);
    this.tilt(art);
  }
  updatePager = () => {
    const rail = this.rail;
    if (!rail || !rail.isConnected) return;
    const max = rail.scrollWidth - rail.clientWidth;
    const prev = this.main.querySelector('[data-do=scroll-left]');
    const next = this.main.querySelector('[data-do=scroll-right]');
    prev.disabled = rail.scrollLeft < 1;
    next.disabled = rail.scrollLeft > max - 1;
    rail.classList.toggle('can-page', !this.expanded && max > 2 && !!rail.querySelector('.card'));
  };
  page(direction) {
    const { rail } = this;
    if (!rail) return;
    const first = rail.querySelector('.card');
    if (!first) return;
    const width = first.getBoundingClientRect().width;
    const step = width + parseFloat(getComputedStyle(rail).columnGap);
    const amount = Math.max(1, Math.floor((rail.clientWidth + step - width) / step + 0.025));
    rail.scrollBy({ left: direction * amount * step, behavior: this.motion });
  }
  revealSelection(animate = true) {
    const { rail } = this;
    if (!rail || this.expanded) return;
    const selected = rail.querySelector('.on-deck-now');
    if (!selected) return;
    const card = selected.getBoundingClientRect(),
      viewport = rail.getBoundingClientRect();
    const delta =
      card.left < viewport.left
        ? card.left - viewport.left - 6
        : card.right > viewport.right
          ? card.right - viewport.right + 6
          : 0;
    if (delta) rail.scrollBy({ left: delta, behavior: animate ? this.motion : 'instant' });
    this.updatePager();
  }
  setFilter(market) {
    if (market !== 'all' && !ASSETS.includes(market)) return;
    this.filter = market;
    const queue = this.records;
    if (queue.length && !queue.some((r) => r.serial === this.current)) this.choose(queue[0].serial);
    else this.refresh();
    this.rail.scrollLeft = 0;
    this.revealSelection(false);
    focusWithoutScroll(this.main.querySelector(`.filter [data-market="${market}"]`));
  }
  toggle() {
    this.expanded = !this.expanded;
    this.refresh();
    this.revealSelection(false);
    focusWithoutScroll(this.main.querySelector('[data-do=view-crate]'));
  }
  select(serial, focus = 'main', scroll = true) {
    if (!this.room.record(serial)) return;
    if (serial !== this.current) this.choose(serial);
    this.revealSelection();
    if (scroll && window.scrollY > 0) window.scrollTo({ top: 0, behavior: this.motion });
    if (focus === 'main') focusWithoutScroll(this.main);
    else if (focus === 'rail')
      focusWithoutScroll(this.rail.querySelector('.on-deck-now button') ?? this.rail);
    else if (focus) focusWithoutScroll(this.main.querySelector(`[data-do="${focus}"]`));
  }
  neighbor(delta, wanted = this.current, records = this.records) {
    if (!records.length) return;
    const now = records.findIndex((r) => r.serial === wanted);
    const idx =
      now < 0
        ? delta > 0
          ? 0
          : records.length - 1
        : (now + delta + records.length) % records.length;
    return records[idx];
  }
  cycle(delta, focus) {
    const next = this.neighbor(delta);
    if (next && next.serial !== this.current) this.select(next.serial, focus, focus !== 'rail');
  }
  key = (e) => {
    if (
      e.defaultPrevented ||
      e.repeat ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.shiftKey ||
      e.isComposing ||
      !this.enabled() ||
      !this.art?.isConnected
    )
      return;
    const bare = e.target === document.body || e.target === this.main;
    const inRail = this.rail?.contains(e.target);
    const cycleButton = e.target.closest?.('.deck-pager button');
    if ((bare || inRail || cycleButton) && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      this.cycle(
        e.key === 'ArrowRight' ? 1 : -1,
        inRail ? 'rail' : (cycleButton?.dataset.do ?? 'main'),
      );
      return;
    }
    if (!bare || e.key !== 'Enter' || this.art.getBoundingClientRect().bottom < 0) return;
    const start = this.main.querySelector('.hero [data-do=start],.hero .instant-only [data-instant]');
    if (start) {
      e.preventDefault();
      start.click();
    }
  };
  tilt(art) {
    const deck = art.querySelector('.on-deck');
    let frame = 0,
      x = 0,
      y = 0;
    const apply = () => {
      frame = 0;
      if (!deck.isConnected) return;
      deck.style.setProperty('--turn-x', (y * -3).toFixed(2) + 'deg');
      deck.style.setProperty('--turn-y', (x * 4.5).toFixed(2) + 'deg');
      deck.style.setProperty('--foil-x', (35 - x * 26 + y * 14).toFixed(2) + '%');
    };
    art.addEventListener(
      'pointermove',
      (e) => {
        if (this.quiet || !fine.matches || e.pointerType === 'touch' || e.buttons) return;
        const bounds = art.getBoundingClientRect();
        x = clamp(((e.clientX - bounds.left) / bounds.width) * 2 - 1);
        y = clamp(((e.clientY - bounds.top) / bounds.height) * 2 - 1);
        if (!frame) frame = requestAnimationFrame(apply);
      },
      { passive: true },
    );
    art.addEventListener('pointerleave', () => {
      if (frame) cancelAnimationFrame(frame);
      x = y = 0;
      apply();
    });
  }
}
