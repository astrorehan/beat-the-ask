import { BEAT } from '../shared/rules.js';

// A short listening aid, separate from the mastered song. Three high
// metronome clicks place each hit. A low, damped knock plays at the actual
// adjusted offset. Mix both passes on one sample clock to avoid timer jitter.
export const RATE = 48000;
export const PASS = 1750;
export const ON_BEAT = 150 + BEAT * 2;
export function comparisonPcm(first, second) {
  const result = new Float32Array((2 * PASS * RATE) / 1000);
  function strike(ms, hz, duration, gain, attack) {
    const at = Math.round((ms * RATE) / 1000);
    const count = Math.round(duration * RATE);
    for (let i = 0; i < count; i++) {
      const x = i / RATE;
      const env = Math.min(1, x / attack) * Math.exp((-6.3 * i) / count);
      const phase = 2 * Math.PI * hz * x;
      result[at + i] += gain * env * (Math.sin(phase) + 0.26 * Math.sin(2.79 * phase));
    }
  }
  for (const [i, offset] of [first, second].entries()) {
    if (!Number.isSafeInteger(offset) || Math.abs(offset) > 250) throw Error('Invalid timing.');
    const at = i * PASS + ON_BEAT;
    for (const n of [2, 1, 0])
      strike(at - n * BEAT, n ? 1240 : 1760, 0.086, n ? 0.17 : 0.21, 0.00085);
    strike(at + offset, 311, 0.204, 0.37, 0.0011);
  }
  return result;
}

export function timingPlayer({ $, en, pauseMedia, deck }) {
  const button = $('#hear-timing');
  const label = $('#timing-label');
  const hint = $('#timing-now');
  const table = $('.trace-table');
  let samples = null,
    context = null,
    node = null,
    frame = 0,
    active = false,
    generation = 0;
  if (window.AudioContext) $('#timing-demo').hidden = false;

  function render() {
    label.textContent = active
      ? en('Stop timing demo', 'Hentikan contoh')
      : en('Hear the timing', 'Dengarkan ketukan');
    button.querySelector('use').setAttribute('href', active ? '#bars' : '#triangle');
  }
  function stop() {
    generation++;
    if (node) {
      node.onended = null;
      node.stop();
      node.disconnect();
      node = null;
    }
    active = false;
    cancelAnimationFrame(frame);
    delete table.dataset.playing;
    hint.textContent = '';
    render();
  }
  function select(first, second) {
    stop();
    samples = [first, second];
  }
  async function play() {
    if (!samples || !window.AudioContext) return;
    pauseMedia();
    const turn = ++generation;
    active = true;
    render();
    try {
      context = deck.ensure();
      if (context.state !== 'running') await context.resume();
      if (turn !== generation) return;
      const wave = comparisonPcm(...samples);
      const buffer = context.createBuffer(1, wave.length, RATE);
      buffer.copyToChannel(wave, 0);
      node = context.createBufferSource();
      node.buffer = buffer;
      node.connect(deck.master);
      node.onended = () => {
        if (turn === generation) stop();
      };
      const start = context.currentTime + 0.06;
      node.start(start);
      function draw() {
        if (turn !== generation) return;
        const first = (context.currentTime - start) * 1000 < PASS;
        const name = first ? 'first' : 'second';
        if (table.dataset.playing !== name) {
          table.dataset.playing = name;
          hint.textContent = first
            ? en('First take', 'Sesi pertama')
            : en('Final take', 'Sesi akhir');
        }
        frame = requestAnimationFrame(draw);
      }
      draw();
    } catch {
      if (turn !== generation) return;
      stop();
      hint.textContent = en('Audio unavailable', 'Audio tidak tersedia');
    }
  }
  button.addEventListener('click', () => (active ? stop() : play()));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) stop();
  });
  return { stop, select };
}
