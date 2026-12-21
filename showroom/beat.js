// Beat 16 is the only grade that changed between the two published sales.
// Retiming it is a local what-if. Never write into either take or its proof.
import { BEAT, encodeStrike, pointsOf, price as quote, review } from '../shared/rules.js';
import { controlForKey } from '../web/take.js';
import { icon } from '../web/ui.js';

export function retake(data, offset) {
  const pass = data.pass.slice();
  const code = offset === null ? 0 : encodeStrike(offset, true);
  pass[data.beat - 1] = code;
  const score = review(pass).points;
  const buyer = review(data.buyer).points;
  const sale = quote(data.second.ask, data.minimum, score, buyer);
  return { ...sale, score, grade: pointsOf(code), difference: data.first.total - sale.total };
}

export function oneNote({ data, $, all, text, en, mark, price, room, deck, trace }) {
  const panel = $('#one-note');
  const slider = $('#note-offset');
  const play = $('#note-play');
  const mute = $('#note-sound');
  const presets = all('[data-preset]');
  const count = all('.note-count i');
  const record = { ...data.record, lanes: data.lanes };
  const hitIndex = data.beat - 1;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  // Each portrait is packed just once in the self-contained page.
  for (const img of all('[data-portrait]'))
    img.src = $('[data-side="' + img.dataset.portrait + '"] img:not([data-portrait])').src;
  let goal = null,
    frame,
    lastGrade,
    lastStep,
    played = false;
  const when = (ms) =>
    ms === null
      ? en('No tap', 'Tanpa ketukan')
      : ms === 0
        ? en('On time', 'Tepat')
        : Math.abs(ms) + ' ms ' + (ms > 0 ? en('late', 'terlambat') : en('early', 'lebih awal'));

  function show(offset, take = '') {
    const { score, grade, publicPrice, total, helper, seller, difference } = retake(data, offset);
    const result = en(['Miss', 'Good', 'Perfect'], ['Luput', 'Bagus', 'Sempurna'])[grade];
    const label = when(offset);
    mark('preset', take);
    panel.dataset.grade = grade;
    panel.dataset.source = take || 'practice';
    slider.valueAsNumber = offset ?? 250;
    panel.style.setProperty('--position', (slider.valueAsNumber + 250) / 5 + '%');
    slider.setAttribute('aria-valuetext', label + ' · ' + result + ' · ' + price(total));
    text('#note-grade', result + ' · ' + grade + '/2');
    text('#note-when', label);
    text('#note-pass', price(publicPrice));
    text('#note-price', price(total));
    text('#note-seller', en('Seller ', 'Penjual ') + price(seller));
    text('#note-helper', en('Helper ', 'Pemain 1 ') + price(helper));
    const change =
      difference > 0
        ? en('Buyer saves ', 'Pembeli hemat ') + price(difference)
        : difference < 0
          ? en('Buyer pays ', 'Pembeli bayar ') + price(-difference) + en(' more', ' lebih mahal')
          : en('Same price as the first take', 'Sama dengan sesi pertama');
    text(
      '#note-result',
      take
        ? en('Recorded · ', 'Rekaman · ') + score + '/64' + (difference ? ' · ' + change : '')
        : en('Practice · ', 'Latihan · ') + change,
    );
    if (!quiet.matches && lastGrade != null && lastGrade !== grade) {
      $('#note-price').animate?.([{ transform: 'scale(1.09)' }, { transform: 'none' }], {
        duration: 235,
        easing: 'ease-out',
      });
    }
    lastGrade = grade;
    return grade;
  }

  function soundLabel() {
    mute.innerHTML = icon(deck.prefs.silent ? 'muted' : 'volume', 19);
    mute.setAttribute('aria-label', $('#mute').getAttribute('aria-label'));
  }
  function cue(playSound) {
    if (!deck.volume) return;
    try {
      deck.ensure();
      playSound();
    } catch {
      // The count, keyboard and slider still work without a Web Audio device.
      room.sound();
      soundLabel();
    }
  }
  function reset() {
    cancelAnimationFrame(frame);
    goal = null;
    lastStep = -1;
    deck.stopCues();
    delete panel.dataset.counting;
    slider.disabled = false;
    for (const button of presets) button.disabled = false;
    for (const beat of count) beat.classList.remove('on');
    text(
      '#note-prompt',
      played ? en('Try again', 'Coba lagi') : en('Start count-in', 'Mulai hitungan'),
    );
  }
  function finish(offset) {
    played = true;
    reset();
    const grade = show(offset);
    if (offset !== null)
      cue(() => {
        if (grade) deck.note(record, hitIndex);
        else deck.cue('miss', 74, deck.clock, 0.13);
      });
  }

  function tick() {
    const elapsed = performance.now() - goal;
    if (elapsed > BEAT / 2) return finish(null);
    const step = 3 + Math.floor(elapsed / BEAT);
    if (step !== lastStep) {
      lastStep = step;
      for (const [i, beat] of count.entries()) beat.classList.toggle('on', i <= step);
      if (step === 3) text('#note-prompt', en('Tap now!', 'Tekan!'));
    }
    frame = requestAnimationFrame(tick);
  }
  function strike(event) {
    if (goal !== null) {
      // Use the input timestamp, so a late paint cannot turn a hit into a miss.
      const now = performance.now();
      const time =
        event.timeStamp > 0 && Math.abs(now - event.timeStamp) < 1000 ? event.timeStamp : now;
      return finish(Math.round(time - goal));
    }
    deck.stopCues();
    play.focus({ preventScroll: true });
    slider.disabled = true;
    for (const button of presets) button.disabled = true;
    panel.dataset.counting = '';
    text('#note-prompt', en('Tap on four', 'Tekan di 4'));
    goal = performance.now() + 3 * BEAT + 225;
    cue(() => {
      const target = deck.at(goal - performance.now());
      for (let i = 3; i >= 0; i--)
        deck.cue('count', i ? 76 : 84, target - (i * BEAT) / 1000, i ? 0.29 : 0.2);
    });
    tick();
  }

  function open() {
    if (panel.open) return;
    room.pause();
    played = false;
    lastGrade = null;
    reset();
    for (const b of presets)
      b.querySelector('span').textContent = when(data[b.dataset.preset].offset);
    soundLabel();
    show(data.first.offset, 'first');
    panel.showModal();
    panel.scrollTop = 0;
  }
  $('#try-beat').addEventListener('click', open);
  for (const b of presets)
    b.addEventListener('click', () => {
      const name = b.dataset.preset;
      show(data[name].offset, name);
    });
  slider.addEventListener('input', () => show(slider.valueAsNumber));
  mute.addEventListener('click', () => {
    room.sound();
    soundLabel();
  });
  // Score a touch at contact, including when the player holds the pad.
  play.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) strike(e);
  });
  play.addEventListener('click', (e) => {
    if (e.detail === 0) strike(e);
  });
  panel.addEventListener('keydown', (e) => {
    if (controlForKey(e) !== record.lanes[hitIndex]) return;
    e.preventDefault();
    if (!e.repeat) strike(e);
  });
  $('#note-close').addEventListener('click', () => panel.close());
  panel.addEventListener('click', (event) => {
    if (event.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      panel.close();
  });
  $('#note-check').addEventListener('click', () => {
    panel.close();
    trace.openChange();
  });
  panel.addEventListener('close', () => {
    reset();
    if (location.hash === '#beat-16')
      history.replaceState(history.state, '', location.href.split('#')[0]);
  });
  window.addEventListener('pagehide', () => {
    if (panel.open) reset();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && panel.open) reset();
  });
  function followLink() {
    if (location.hash === '#beat-16') open();
    else if (panel.open) panel.close();
  }
  window.addEventListener('hashchange', followLink);
  return { followLink };
}
