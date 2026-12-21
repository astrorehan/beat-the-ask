// The on-deck keys mirror the keyboard-accessible transport. A click,
// a swipe or a drag can only trigger one action per pointer sequence.
export function wireDeck(
  art,
  {
    cycle,
    enabled,
    listen = () => art.querySelector('.preview-pill')?.click(),
    sound = () => document.querySelector('.masthead [data-do=sound]')?.click(),
    seek = () => document.querySelector('#music-seek'),
  },
) {
  wireFader(art.querySelector('[data-fader]'));
  let pointer;
  const cued = () => art.classList.contains('is-cued');
  const cueAt = (e) => {
    if (!pointer.slider || !cued() || !pointer.slider.isConnected) return;
    const slider = pointer.slider;
    const delta = (e.clientX - pointer.x) / pointer.travel;
    const time = Math.min(15.99, Math.max(0, pointer.start + delta * 16));
    if (Math.abs(slider.valueAsNumber - time) < 0.02) return;
    slider.value = time.toFixed(2);
    art.querySelector('.phono-time').textContent = '0:' + String(Math.floor(time)).padStart(2, '0');
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  };
  function reset() {
    pointer = undefined;
    art.classList.remove('scratching');
    art.removeAttribute('data-press');
  }
  art.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button,a,.fader') || !enabled()) return;
    const surface = e.target.closest('.phono, .sleeve');
    const disc = e.target.closest('.pressing');
    const key = surface && 'listen';
    const slider = disc && cued() && seek();
    pointer = {
      x: e.clientX,
      y: e.clientY,
      id: e.pointerId,
      t: e.timeStamp,
      key,
      slider: slider && !slider.disabled ? slider : null,
      start: slider?.valueAsNumber ?? 0,
      travel: disc ? disc.getBoundingClientRect().width : 1,
    };
    if (key) art.dataset.press = key;
    art.setPointerCapture?.(e.pointerId);
  });
  art.addEventListener('pointermove', (e) => {
    if (!pointer || pointer.id !== e.pointerId || !pointer.slider) return;
    if (Math.abs(e.clientX - pointer.x) > 6) {
      pointer.moved = true;
      art.classList.add('scratching');
    }
    if (pointer.moved && (!pointer.update || e.timeStamp - pointer.update > 40)) {
      pointer.update = e.timeStamp;
      cueAt(e);
    }
  });
  art.addEventListener('pointercancel', reset);
  art.addEventListener('lostpointercapture', reset);
  art.addEventListener('pointerup', (e) => {
    if (!pointer || pointer.id !== e.pointerId) return;
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y,
      elapsed = e.timeStamp - pointer.t;
    const { key, moved } = pointer;
    if (moved && enabled()) cueAt(e);
    reset();
    if (moved || !enabled() || elapsed >= 860 || !art.isConnected) return;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.65) return cycle(dx < 0 ? 1 : -1);
    if (!key || Math.hypot(dx, dy) > 11) return;
    listen();
  });
  // Use native activation for the small keys. Opening the preview can
  // reflow the whole deck between pointerup and the browser's touch click.
  art.addEventListener('click', (e) => {
    const key = e.target.closest('[data-drive]')?.dataset.drive;
    if (!key || !enabled()) return;
    e.stopPropagation();
    if (key === 'previous-record' || key === 'next-record') {
      const direction = key === 'previous-record' ? -1 : 1;
      if (art.classList.contains('is-playing')) {
        const skip = document.querySelector(
          '#player [data-do="' + (direction < 0 ? 'previous' : 'next') + '-preview"]',
        );
        if (skip && !skip.hidden && !skip.disabled) return skip.click();
      }
      return cycle(direction);
    }
    if (key === 'sound') return sound();
    listen();
  });
}

// Some touch engines lock a range gesture to its unrotated axis. Project
// the pointer onto the rendered slot so a vertical drag follows the fader.
// Leave range keyboard behavior, semantics and the volume event path intact.
function wireFader(input) {
  if (!input) return;
  const slot = input.parentElement;
  let drag;
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const projection = (e.clientX - drag.x) * drag.a + (e.clientY - drag.y) * drag.b;
    const level = Math.max(0, Math.min(100, Math.round(50 + (100 * projection) / drag.length)));
    if (input.valueAsNumber === level) return;
    input.valueAsNumber = level;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  input.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button || e.pointerType === 'mouse') return;
    const r = slot.getBoundingClientRect();
    const css = getComputedStyle(slot);
    const { a, b } = new DOMMatrixReadOnly(css.transform);
    const length = parseFloat(css.width);
    if (!length) return;
    e.preventDefault();
    input.setPointerCapture(e.pointerId);
    input.focus({ preventScroll: true });
    drag = {
      id: e.pointerId,
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
      a,
      b,
      length,
      start: input.value,
    };
    slot.classList.add('adjusting');
    move(e);
  });
  input.addEventListener('pointermove', move);
  function end(e) {
    if (!drag || drag.id !== e.pointerId) return;
    if (e.type === 'pointerup') move(e);
    const changed = drag.start !== input.value;
    drag = undefined;
    slot.classList.remove('adjusting');
    if (changed) input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  input.addEventListener('pointerup', end);
  input.addEventListener('pointercancel', end);
  input.addEventListener('lostpointercapture', end);
}

// A native range keeps the projected level control accessible to keyboards.
// Readout and handle always use the same normalized value as the audio deck.
export function reflectFader(art, prefs) {
  const fader = art?.querySelector('[data-fader]');
  if (!fader) return;
  const level = prefs.silent ? 0 : prefs.volume;
  if (fader.valueAsNumber !== level) fader.value = String(level);
  fader.setAttribute('aria-valuetext', prefs.silent ? 'Muted' : level + '%');
  fader.parentElement.style.setProperty('--level', level / 100);
  fader.nextElementSibling.dataset.value = level + '%';
  const mute = art.querySelector('[data-drive=sound]');
  mute.title = level ? 'Mute sound' : 'Turn sound on';
  art.classList.toggle('deck-silent', !level);
}

export function adjustFader(prefs, level) {
  if (level > 0) prefs.volume = level;
  prefs.silent = level === 0;
}

// Keep the label under the stylus while scrubbing, even when paused.
// During playback the browser advances it without a frame callback.
export function cueLabel(arm, seconds) {
  const label = arm?.parentElement?.querySelector('.disc-ink');
  const spin = label
    ?.getAnimations?.()
    .find((animation) => animation.animationName === 'platter-spin');
  if (spin) spin.currentTime = 1000 * seconds;
}

// The short VU bars show a peak envelope of the actual two channels.
// Sample on the existing transport tick, with no extra AudioNode or timer.
export function showLevels(el, pcm, seconds, gain) {
  const from = Math.max(0, Math.floor(seconds * pcm.sampleRate));
  const end = Math.min(pcm.left.length, from + Math.floor(pcm.sampleRate / 30));
  for (const [index, channel] of [pcm.left, pcm.right].entries()) {
    let peak = 0;
    for (let i = from; i < end; i += 8) peak = Math.max(peak, Math.abs(channel[i]));
    // The twelve lights saturate at -4 dB and the last one goes out at -34 dB.
    const bars = Math.min(12, Math.max(0, Math.round((34 + 20 * Math.log10(peak * gain)) / 2.5)));
    const strip = el.children[index];
    if (strip.dataset.bars !== String(bars)) {
      strip.dataset.bars = String(bars);
      strip.style.transform = 'scaleX(' + bars / 12 + ')';
    }
  }
}
