import { cueLabel, showLevels } from './turntable.js';
import { soundData, songKey } from '../audio/score.js';
import { position } from '../audio/playback.js';
import { ASSETS } from '../shared/rules.js';
import { action, esc, icon, pad, skin, sleeve, tool, marketIcon, renameSleeve } from './ui.js';
import { attr, dataID } from './pieces.js';
import { followNote, trace } from './market.js';
import { priceTape, priceControls, followPrice } from './preview-map.js';
import { followGroove } from './arm.js';
import { CrateMix, defaultSide, crateTransport } from './queue.js';

export const timeStamp = (seconds) => '0:' + pad(Math.min(59, Math.max(0, Math.floor(seconds))), 2);
export { defaultSide } from './queue.js';
const label = (side) =>
  ({ a: 'Side A', b: 'Side B', assist: 'Assist', run: 'Your take' })[side] ?? 'Side A';

export function peaks(pcm, count = 88) {
  const min = 9,
    step = pcm.left.length / count;
  let max = 0;
  const values = Array.from({ length: count }, (_, i) => {
    const end = Math.floor((i + 1) * step);
    let energy = 0;
    for (let n = Math.floor(i * step); n < end; n += 12) {
      const v = pcm.left[n] + pcm.right[n];
      energy += v * v;
    }
    max = Math.max(max, energy);
    return energy;
  });
  return values.map((n) => Math.round(min + (100 - min) * Math.pow(n / (max || 1), 0.52)));
}
export const waveform = (values) => values.map((v) => `<i style="height:${v}%"></i>`).join('');

export function playerView(room, r, side, paused, loop, mix = null, prices = false) {
  const chart = !!r.serial && prices;
  const options = ['a'];
  if (r.lead?.points || r.backing?.points) options.push('b');
  if (r.assist?.points) options.push('assist');
  const sides =
    options.length > 1
      ? `<div class="player-sides" role="group" aria-label="Choose side">
   ${options.map((key) => action('set-side', key === 'assist' ? 'Assist' : key.toUpperCase(), 'side-btn', `aria-label="${label(key)}" aria-pressed="${side === key}" data-side="${key}"`)).join('')}
    </div>`
      : '';
  const active = paused ? 'Play' : 'Pause';
  const track = `${sleeve(r, room.state.operator, { small: true })}
      <span class="player-label"><b>${esc(r.title)}</b><span>${mix ? `<strong class="queue-counter">${icon('stack', 13)}<span>${mix.label}</span></strong> ${label(side)}` : marketIcon(r.asset, 13) + ASSETS[r.asset] + '/USD · ' + label(side)}</span></span>`;
  return `<div class="small-player" style="${skin(r.artwork)}">
    ${
      r.serial
        ? action(
            'open-listening',
            track,
            'player-track',
            dataID(r) + ' aria-label="Show ' + esc(r.title) + ' in store"',
          )
        : '<div class="player-track">' + track + '</div>'
    }
    <div class="transport" role="group" aria-label="Preview controls">
      ${tool('previous-preview', 'skip', 'Preview previous record', 'skip-track previous', 18)}
      ${tool('music-toggle', paused ? 'play' : 'pause', active + ' preview', 'player-toggle deck-button', 17)}
      ${tool('next-preview', 'skip', 'Preview next record', 'skip-track', 18)}
    </div>
    <div class="playback-strip"><div class="scrubber${r.serial ? ' with-prices' : ''}${chart ? ' show-prices' : ''}">
      <span data-time aria-hidden="true">0:00</span>
      <div class="wave-seek">
        ${chart ? priceTape(r) : '<div class="wave-bars"></div><div class="wave-bars wave-done"></div>'}
        <input id="music-seek" type="range" min="0" step="0.01" max="15.99" value="0" aria-label="Seek in preview">
      </div>${chart ? '' : '<span class="duration">0:16</span>'}${priceControls(r, chart)}
    </div>
    ${sides}</div>
    ${tool('loop', 'repeat', 'Repeat preview', 'loop-toggle', 18, attr('mode', 'loop') + ` aria-pressed="${loop}"`)}
    ${r.serial ? tool('export', 'download', 'Download music', 'player-save', 19, dataID(r)) : ''}
    ${tool('stop-music', 'x', 'Close player', 'close-player', 20)}
  </div>`;
}

export class Listener {
  constructor({ room, sheet, deck, fail, el }) {
    Object.assign(this, { room, sheet, deck, fail, el });
    this.home = document.createComment('floating player');
    el.before(this.home);
    this.studioWidth = matchMedia('(min-width: 766px)');
    this.studioWidth.addEventListener('change', () => this.dock());
    this.ticket = 0;
    this.frameId = 0;
    this.loop = false;
    this.prices = false;
    this.lastNote = -1;
    this.paused = true;
    this.refreshTick = 0;
    this.result = null;
    window.addEventListener(
      'resize',
      () => {
        if (!this.record) return;
        cancelAnimationFrame(this.reflow);
        this.reflow = requestAnimationFrame(() => this.keepOfferVisible());
      },
      { passive: true },
    );
  }
  $ = (selector) => this.el.querySelector(selector);
  get playing() {
    return !this.paused && !!this.part;
  }
  get seconds() {
    return this.part ? position(this.part, this.deck.outputNow()) : this.offset || 0;
  }

  warm(r, side = defaultSide(r)) {
    if (this.playing || this.loading || this.deck.cache.pending.size || document.hidden) return;
    const key = songKey(soundData(r, side));
    if (this.deck.cache.completed.has(key)) return;
    this.deck.cache.get(soundData(r, side)).catch(() => {});
  }

  // Dock desktop playback above the crate, or within the instrument for
  // a draft. Restore the same controls on phones and other pages.
  dock() {
    const place = this.record?.serial === 0 ? '.studio-preview' : '.store';
    const target = this.record && this.studioWidth.matches && document.querySelector(place);
    if ((target || this.home.parentElement) === this.el.parentElement) return;
    const focus = this.el.contains(document.activeElement) && document.activeElement;
    if (target) target.insertBefore(this.el, target.querySelector('.shelf,.empty-listings'));
    else this.home.after(this.el);
    if (focus) focus.focus({ preventScroll: true });
  }

  // Keep the hero, cards and dialogs aligned with the current transport.
  reflect() {
    this.dock();
    crateTransport(this.mix, this.playing, this.loading);
    const key = this.record?.serial;
    const canSkip = !!this.mix || this.canSkip?.();
    for (const button of this.el.querySelectorAll('.skip-track')) button.hidden = !canSkip;
    for (const button of document.querySelectorAll('[data-do="listen"],[data-do="preview-draft"]')) {
      const same = Number(button.dataset.serial ?? 0) === key;
      const side = button.dataset.side;
      const selected = same && (!side || side === this.side);
      const active = selected && this.playing;
      const loading = selected && this.loading && !this.part;
      button.classList.toggle('is-playing', active);
      const prev = button.dataset.playState ?? 'play';
      const current = loading ? 'loading' : active ? 'pause' : 'play';
      if (current === prev) continue;
      button.dataset.playState = current;
      const mode = button.querySelector('.preview-mode');
      if (mode) {
        button.dataset.wasTitle ??= button.getAttribute('aria-label') ?? '';
        const caption = loading ? 'Loading' : active ? 'Pause' : 'Preview';
        const glyph = loading
          ? '<span class="loader"></span>'
          : icon(active ? 'pause' : 'headphones', 18);
        mode.innerHTML = glyph + '<span>' + caption + '</span>';
        button.setAttribute(
          'aria-label',
          current === 'play' ? button.dataset.wasTitle : caption + ' preview',
        );
        if (loading) button.setAttribute('aria-busy', 'true');
        else button.removeAttribute('aria-busy');
        continue;
      }
      button.dataset.orig ??= button.innerHTML;
      button.dataset.wasTitle ??= button.getAttribute('aria-label') ?? '';
      if (current === 'play') {
        button.innerHTML = button.dataset.orig;
        if (button.dataset.wasTitle) {
          button.setAttribute('aria-label', button.dataset.wasTitle);
          button.title = button.dataset.wasTitle;
        } else button.removeAttribute('aria-label');
        button.removeAttribute('aria-busy');
        continue;
      }
      const txt = loading ? 'Loading…' : 'Pause';
      const sym = loading ? '<span class="loader"></span>' : icon('pause', 18);
      const small = button.classList.contains('tool');
      button.innerHTML = small ? sym : sym + ' ' + (side && !loading ? txt + ' ' + label(side) : txt);
      button.setAttribute('aria-label', loading ? 'Loading preview' : 'Pause preview');
      if (button.title) button.title = loading ? 'Loading preview' : 'Pause preview';
      if (loading) button.setAttribute('aria-busy', 'true');
      else button.removeAttribute('aria-busy');
    }
    const hero = document.querySelector('.hero');
    const onPlatter = !!(hero && Number(hero.dataset.id) === key && this.pcm);
    const active = onPlatter && this.playing;
    this.marker =
      key && this.playing ? document.querySelector(`[data-card="${key}"] .card-cursor`) : null;
    if (this.marker) this.points = trace(this.record.prices, { width: 112, height: 36, margin: 3 });
    if (this.marker) this.advanceBars(Math.min(31, Math.floor(this.seconds * 2)));
    const machine = hero?.querySelector('.hero-art');
    if (onPlatter && machine?.querySelector('.deck-pager')?.contains(document.activeElement))
      this.$('.player-toggle')?.focus({ preventScroll: true });
    machine?.classList.toggle('is-playing', active);
    machine?.classList.toggle('is-cued', onPlatter);
    this.meter = active ? machine.querySelector('.phono-meter') : null;
    if (machine) {
      const record = machine.querySelector('.pressing');
      if (record) record.title = onPlatter ? 'Drag left or right to seek' : 'Preview record';
    }
    this.arm = onPlatter
      ? hero.querySelector('.pickup')
      : key === 0
        ? document.querySelector('.studio-art .pickup')
        : null;
    followGroove(this.arm, this.seconds / 16);
    cueLabel(this.arm, this.seconds);
    const disc = hero?.querySelector('[data-disc-side]');
    if (disc) disc.textContent = onPlatter && this.side !== 'a' ? 'B' : 'A';
    const owned = this.sheet.$('.celebration');
    const playing = !!owned && Number(owned.dataset.record) === key && this.playing;
    owned?.classList.toggle('is-playing', playing);
    if (owned) {
      const face = owned.querySelector('[data-disc-side]');
      if (face) face.textContent = playing && this.side !== 'a' ? 'B' : 'A';
    }
    this.ownedArm = playing ? owned.querySelector('.pickup') : null;
    followGroove(this.ownedArm, this.seconds / 16);
    document.querySelector('.studio-art')?.classList.toggle('is-playing', key === 0 && this.playing);
    this.followDraft?.(
      key === 0 && this.pcm ? this.record : null,
      Math.min(31, Math.floor(this.seconds * 2)),
    );
  }
  advanceBars(index) {
    if (this.marker) {
      const [x, y] = this.points[index];
      this.marker.setAttribute('cx', x);
      this.marker.setAttribute('cy', y);
    }
  }
  labelDraft({ title, artwork }) {
    if (this.record?.serial !== 0) return;
    const coverChanged = this.record.artwork !== artwork;
    Object.assign(this.record, { title, artwork });
    if (!this.pcm) return;
    const cover = this.$('.player-track .cover');
    this.$('.player-label b').textContent = title;
    if (coverChanged) {
      this.$('.small-player').setAttribute('style', skin(artwork));
      cover.outerHTML = sleeve(this.record, this.room.state.operator, { small: true });
    } else renameSleeve(cover, title);
  }
  display() {
    const before = this.el.contains(document.activeElement) ? document.activeElement : null;
    const focus = before?.dataset.do;
    const sideKey = before?.dataset.side;
    this.el.hidden = false;
    this.el.innerHTML = playerView(
      this.room,
      this.record,
      this.side,
      this.paused,
      this.loop,
      this.mix,
      this.prices,
    );
    this.chart = this.$('.show-prices');
    this.noteText = '';
    if (this.chart) this.lastNote = -1;
    else if (this.pcm) {
      const values = waveform(peaks(this.pcm));
      this.el.querySelectorAll('.wave-bars').forEach((w) => (w.innerHTML = values));
    }
    this.reflect();
    this.showTime();
    if (before) {
      const control = focus
        ? this.$(
            `[data-do="${CSS.escape(focus)}"]${sideKey ? '[data-side="' + CSS.escape(sideKey) + '"]' : ''}`,
          )
        : this.$('#music-seek');
      (control || this.$('.player-toggle')).focus({ preventScroll: true });
    }
  }
  keepOfferVisible() {
    if (this.sheet.open || !this.record || this.el.hidden || this.studioWidth.matches) return;
    const card = document.querySelector('.hero');
    if (!card || Number(card.dataset.id) !== this.record.serial) return;
    const reduce = this.deck.prefs.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const offer = card.querySelector('.hero-actions').getBoundingClientRect();
    const obscured = offer.bottom - this.el.getBoundingClientRect().top + 13;
    if (obscured <= 0 || obscured > innerHeight * 0.3 || offer.top < 0) return;
    window.scrollBy({ top: Math.ceil(obscured), behavior: reduce ? 'instant' : 'smooth' });
  }
  showTime() {
    if (!this.record || this.el.hidden) return;
    const s = this.seconds;
    const slider = this.$('#music-seek');
    if (!slider) return;
    if (this.meter) showLevels(this.meter, this.pcm, s, this.deck.volume);
    slider.value = String(s);
    this.$('.wave-seek').style.setProperty('--played', String(Math.min(100, (s * 100) / 16)) + '%');
    const label = this.$('[data-time]');
    if (label.textContent !== timeStamp(s)) label.textContent = timeStamp(s);
    const index = Math.min(31, Math.floor(s * 2));
    if (index !== this.lastNote) {
      if (this.chart) this.noteText = ', ' + followPrice(this.chart, this.record, index);
      if (this.record.serial === 0 && !this.loading) this.followDraft?.(this.record, index);
      this.advanceBars(index);
      followGroove(this.arm, (index + 1) / 32);
      followGroove(this.ownedArm, (index + 1) / 32);
      if (this.sheet.open) followNote(this.sheet.el, this.record, index);
      this.lastNote = index;
    }
    const description = timeStamp(s) + ' of 0:16' + this.noteText;
    if (slider.getAttribute('aria-valuetext') !== description)
      slider.setAttribute('aria-valuetext', description);
  }
  draw = (ts) => {
    if (!this.playing) return;
    if (ts - this.refreshTick > 33) {
      this.showTime();
      this.refreshTick = ts;
    }
    this.frameId = requestAnimationFrame(this.draw);
  };
  async playCrate(records, serial) {
    if (this.mix) {
      if (this.loading) return this.close();
      return this.toggle();
    }
    if (!records.length) return;
    this.mix = new CrateMix(records, serial);
    this.loop = false;
    const r = this.mix.current;
    const same = this.record?.serial === r.serial;
    if (same && this.pcm && !this.loading) {
      this.launch(this.seconds, 0.012);
      this.display();
      return;
    }
    return this.play(r, undefined, { force: true, inQueue: true });
  }
  clearMix() {
    this.mix?.cancel();
    this.mix = null;
  }
  async skipMix(delta) {
    const before = this.record?.serial;
    const r = this.mix.step(delta);
    this.followMix?.(before, r, true);
    return this.play(r, undefined, { force: true, skip: true, inQueue: true });
  }
  ended = (part) => {
    if (this.part !== part) return;
    const next = this.mix?.advance();
    if (!next) return this.close();
    const previous = this.record.serial;
    const { record, pcm, side } = next;
    if (!next.part || next.part.stopped) {
      this.followMix?.(previous, record, false);
      this.play(record, side, { force: true, skip: true, inQueue: true }).catch(this.fail);
      return;
    }
    // Web Audio has already crossed the boundary. Move the controls
    // onto the new part without restarting it or seeking the audio.
    this.ticket++;
    this.record = record;
    this.pcm = pcm;
    this.part = next.part;
    this.side = side;
    this.offset = 0;
    this.lastNote = -1;
    this.mix.prime(this.deck, this.part, this.ended);
    this.followMix?.(previous, record, false);
    this.display();
  };
  launch(offset = 0, fade) {
    const previous = this.part;
    const start = offset >= 15.995 ? 0 : offset;
    const part = this.deck.part(this.pcm, {
      loop: this.loop,
      offset: start,
      fade,
      onend: () => this.ended(part),
    });
    if (previous) previous.stop(fade);
    this.part = part;
    this.offset = start;
    this.paused = false;
    this.mix?.prime(this.deck, part, this.ended);
    cancelAnimationFrame(this.frameId);
    this.frameId = requestAnimationFrame(this.draw);
  }
  async play(
    r,
    side = defaultSide(r),
    { keep = false, force = false, skip = false, inQueue = false } = {},
  ) {
    const same = this.record?.serial === r.serial;
    if (!same && !inQueue) this.clearMix();
    if (!force && same && side === this.side) {
      if (this.loading) return this.close();
      return this.toggle();
    }
    const swap = !!(same && keep && this.pcm);
    this.mix?.cancel();
    const token = ++this.ticket;
    if (!swap) {
      this.part?.stop();
      this.part = null;
      this.pcm = null;
      this.offset = 0;
      this.paused = true;
      if (!skip) this.el.hidden = true;
    }
    this.record = r;
    this.side = side;
    this.loading = true;
    this.lastNote = -1;
    if (skip) {
      this.display();
      this.$('.player-toggle').innerHTML = '<span class="loader"></span>';
      this.$('.player-toggle').disabled = true;
      this.$('#music-seek').disabled = true;
    } else this.reflect();
    try {
      const context = this.deck.ensure();
      this.unmute?.();
      const pcm = await this.deck.cache.get(soundData(r, side));
      if (token !== this.ticket) return;
      if (context.state === 'closed') throw Error('Sound is unavailable. Try again.');
      const t = swap ? this.seconds : 0;
      this.pcm = pcm;
      this.loading = false;
      if (!swap || !this.paused) this.launch(t, swap ? 0.035 : 0.008);
      this.display();
      if (!swap) this.keepOfferVisible();
    } catch (e) {
      if (token !== this.ticket) return;
      this.close();
      throw e;
    }
  }
  pause() {
    if (!this.part) return;
    this.mix?.cancel();
    this.offset = this.seconds;
    this.part.stop();
    this.part = null;
    this.paused = true;
    cancelAnimationFrame(this.frameId);
    this.display();
  }
  toggle() {
    if (!this.pcm) return;
    if (!this.paused) return this.pause();
    this.unmute?.();
    this.launch(this.offset);
    this.display();
  }
  setLoop() {
    this.loop = !this.loop;
    if (this.playing) this.launch(this.seconds, 0.012);
    this.$('[data-do=loop]').setAttribute('aria-pressed', String(this.loop));
  }
  seek(seconds) {
    if (!this.pcm) return;
    if (this.paused) this.offset = seconds;
    else this.launch(seconds, 0.007);
    this.showTime();
    cueLabel(this.arm, seconds);
  }
  close() {
    const restore = this.el.contains(document.activeElement);
    const serial = this.record?.serial;
    this.ticket++;
    this.clearMix();
    this.part?.stop();
    this.part = null;
    this.record = null;
    this.pcm = null;
    this.paused = true;
    this.loading = false;
    this.el.hidden = true;
    this.el.replaceChildren();
    this.chart = null;
    cancelAnimationFrame(this.frameId);
    this.reflect();
    if (restore) {
      const target = serial
        ? document.querySelector(`[data-do="listen"][data-serial="${serial}"]`)
        : document.querySelector('[data-do=preview-draft]');
      const area = target?.getBoundingClientRect();
      const visible = area && area.bottom > 0 && area.top < innerHeight;
      (visible ? target : document.querySelector('#main'))?.focus({ preventScroll: true });
    }
  }
  async click(cmd, el, record) {
    switch (cmd) {
      case 'listen': {
        const same = this.record?.serial === record.serial;
        const side = el.dataset.side ?? (same ? this.side : defaultSide(record));
        return this.play(record, side, { keep: true });
      }
      case 'music-toggle':
        return this.toggle();
      case 'preview-prices':
        this.prices = !this.prices;
        return this.display();
      case 'set-side': {
        if (el.dataset.side === this.side) return;
        return this.play(this.record, el.dataset.side, { keep: true, force: true });
      }
      case 'stop-music':
        return this.close();
      case 'loop':
        return this.setLoop();
    }
  }
}
