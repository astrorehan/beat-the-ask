import { position } from '../audio/playback.js';
import { soundData, soloPart } from '../audio/score.js';
import { isDevnetSale, samples } from '../shared/samples.js';
import { BEAT } from '../shared/rules.js';
import { openEdition } from '../web/edition.js';
import { saleAudit } from '../web/sale-audit.js';
import { responseAt, responsePart } from '../web/harmony.js';
import { icon, pad } from '../web/ui.js';

// Join two real parts on one clock. The piano is identical across the
// switch. Only the helper fades in, even if the listener changes their
// mind in the middle of a note. The two prices describe the whole take.
export async function readDuet(edition) {
  if (!isDevnetSale(edition)) throw Error('Expected the recorded devnet sale.');
  const checked = await openEdition(edition, samples.devnet.operator);
  const { r, inputs } = checked;
  const {
    paid: total,
    solo,
    seller,
    helper,
    confirmedWithinBeat,
  } = saleAudit(checked, edition.links);
  return {
    score: soundData(r, 'b'),
    inputs,
    confirmedWithinBeat,
    total,
    solo,
    seller,
    helper,
    saved: solo - total,
    piano: responsePart(r, r.lead.notes, false),
    guitar: responsePart(r, r.backing.notes, true),
  };
}

const entrance = 4;
const duration = 16;
const stamp = (t) => '0:' + pad(Math.floor(t), 2);

export function hearDuet({ $, deck, en, room, price, edition }) {
  const panel = $('#deal'),
    invite = $('#hear-deal');
  const solo = $('#deal-solo'),
    duet = $('#deal-both');
  const play = $('#deal-play'),
    seek = $('#deal-seek'),
    isolate = $('#deal-isolate'),
    mute = $('#deal-sound');
  const status = $('#deal-status'),
    speed = $('#deal-speed'),
    proof = $('#deal-receipts');
  const buyer = $('#deal-buyer'),
    helper = $('#deal-helper');
  let prepared,
    audio,
    session,
    buyerBars,
    helperBars,
    frame,
    run = 0,
    offset = 0;
  let automatic = true,
    stripped = false,
    both = false;
  const gains = { base: 0.51, market: 0.25, piano: 0.875, guitar: 0.91 };

  async function render() {
    const sale = await readDuet(edition);
    const [band, market, piano, guitar] = await Promise.all([
      deck.cache.library.band('afterglow'),
      ...['market', 'lead', 'reply'].map((key) => deck.cache.get(soloPart(sale.score, key))),
    ]);
    return { sale, band, market, piano, guitar };
  }
  function strip(node, notes, label) {
    const count = notes.filter(Boolean).length;
    node.querySelector('small').textContent = label + ' · ' + count + en(' notes', ' nada');
    const bars = notes.map((hit) => {
      const bar = document.createElement('i');
      if (hit) bar.style.setProperty('--size', 22 + hit.lane * 16 + hit.grade * 10 + '%');
      return bar;
    });
    node.querySelector('div').replaceChildren(...bars);
    let last = -1;
    return (t, enabled) => {
      const n = enabled && t < duration ? responseAt(notes, t * 1000, node === helper) : -1;
      if (n === last) return;
      bars[last]?.classList.remove('active');
      if (notes[n]) bars[n].classList.add('active');
      last = n;
    };
  }
  function sound() {
    mute.innerHTML = icon(deck.volume ? 'volume' : 'muted', 19);
    mute.setAttribute('aria-label', $('#mute').getAttribute('aria-label'));
  }
  function select(together) {
    both = together;
    session?.reply.level(both ? gains.guitar : 0);
    solo.setAttribute('aria-pressed', String(!both));
    duet.setAttribute('aria-pressed', String(both));
    panel.dataset.mix = both ? 'duet' : 'solo';
    const { saved, seller, helper } = audio.sale;
    status.textContent = both
      ? en('Buyer saved ', 'Pembeli hemat ') +
        price(saved) +
        en('. Seller got ', '. Penjual menerima ') +
        price(seller) +
        en(', helper ', ', pemain pertama ') +
        price(helper) +
        '.'
      : automatic
        ? en(
            'Piano first. The helper’s guitar joins after four seconds.',
            'Dengar pianonya. Gitar pemain pertama masuk setelah empat detik.',
          )
        : en(
            'The buyer plays the same notes without the shared discount.',
            'Pembeli memainkan nada yang sama tanpa potongan dari pemain pertama.',
          );
  }
  function buttons() {
    const ended = offset >= duration && !session;
    const symbol = session ? 'pause' : ended ? 'retry' : 'play';
    play.innerHTML = icon(symbol, 18);
    play.setAttribute(
      'aria-label',
      session ? en('Pause', 'Jeda') : ended ? en('Replay', 'Putar ulang') : en('Play', 'Putar'),
    );
  }
  function time() {
    return session ? position(session.base, deck.outputNow()) : offset;
  }
  function draw() {
    const t = time();
    const joined = t >= entrance;
    if (automatic && both !== joined) select(joined);
    seek.valueAsNumber = t;
    seek.style.setProperty('--elapsed', (t / duration) * 100 + '%');
    const clock = $('#deal-clock');
    if (clock.textContent !== stamp(t) || !seek.getAttribute('aria-valuetext')) {
      clock.textContent = stamp(t);
      seek.setAttribute('aria-valuetext', stamp(t) + ' / 0:16');
    }
    buyerBars(t, true);
    helperBars(t, both);
    if (session) frame = requestAnimationFrame(draw);
  }
  function pause() {
    if (!session) return;
    offset = time();
    cancelAnimationFrame(frame);
    for (const track of Object.values(session)) track.stop();
    session = null;
    buttons();
  }
  function start(where) {
    pause();
    if (where >= duration) {
      where = 0;
      automatic = true;
    }
    if (automatic) select(where >= entrance);
    offset = where;
    // Bring the two played parts forward in this listening exercise.
    // The full recordings retain their original balance.
    const { band, market, piano, guitar } = audio;
    const base = deck.part(band, {
      offset,
      gain: stripped ? 0 : gains.base,
      fade: 0.01,
      onend() {
        if (session?.base !== base) return;
        pause();
        offset = duration;
        draw();
        buttons();
      },
    });
    const part = (pcm, gain) => deck.part(pcm, { at: base.origin, gain, fade: 0.009 });
    session = {
      base,
      theme: part(market, stripped ? 0 : gains.market),
      lead: part(piano, gains.piano),
      reply: part(guitar, both ? gains.guitar : 0),
    };
    buttons();
    draw();
  }

  function ready(value) {
    play.disabled = seek.disabled = solo.disabled = duet.disabled = isolate.disabled = !value;
  }
  async function open() {
    if (panel.open) return;
    room.pause();
    const ticket = ++run;
    ready(false);
    stripped = false;
    isolate.setAttribute('aria-pressed', 'false');
    panel.dataset.mix = 'loading';
    panel.showModal();
    panel.scrollTop = 0;
    sound();
    speed.textContent = '';
    proof.textContent = en('Open devnet receipts', 'Lihat bukti devnet');
    status.textContent = en('Checking the signed duet…', 'Memeriksa tanda tangan duet…');
    try {
      deck.ensure();
      if (!prepared) {
        // Allow the sheet to paint before checking the public receipts.
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
        if (run !== ticket || !panel.open) return;
        prepared ??= render();
      }
      const result = await prepared;
      if (run !== ticket || !panel.open) return;
      audio = result;
      const { sale } = result;
      solo.querySelector('b').textContent = price(sale.solo);
      duet.querySelector('b').textContent = price(sale.total);
      buyerBars = strip(buyer, sale.piano, 'Piano');
      helperBars = strip(helper, sale.guitar, en('Guitar', 'Gitar'));
      speed.textContent =
        'MagicBlock · ' +
        sale.confirmedWithinBeat +
        '/' +
        sale.inputs +
        en(' confirmations under ', ' konfirmasi di bawah ') +
        BEAT +
        ' ms';
      proof.textContent = en(
        'Two scripted guests · Inspect signed taps ↗',
        'Dua pemain otomatis · Periksa tanda tangan ↗',
      );
      automatic = true;
      ready(true);
      start(0);
    } catch {
      prepared = undefined;
      if (run !== ticket || !panel.open) return;
      pause();
      ready(false);
      status.textContent = en(
        'Unable to check or play this recording. Open the devnet player below.',
        'Rekaman belum bisa diperiksa atau diputar. Buka pemutar devnet di bawah.',
      );
    }
  }
  invite.addEventListener('click', open);
  for (const button of [solo, duet])
    button.addEventListener('click', () => {
      automatic = false;
      select(button === duet);
      if (session) return;
      if (offset >= duration) start(0);
      else draw();
    });
  play.addEventListener('click', () => (session ? pause() : start(offset)));
  // Strip the accompaniment and market melody together without moving
  // either player's clock or changing the selected offer.
  isolate.addEventListener('click', () => {
    stripped = !stripped;
    isolate.setAttribute('aria-pressed', String(stripped));
    session?.base.level(stripped ? 0 : gains.base);
    session?.theme.level(stripped ? 0 : gains.market);
  });
  mute.addEventListener('click', () => {
    room.sound();
    sound();
  });
  seek.addEventListener('input', () => {
    const target = seek.valueAsNumber;
    if (session) {
      if (target < duration) return start(target);
      pause();
    }
    offset = target;
    draw();
    buttons();
  });
  $('#deal-close').addEventListener('click', () => panel.close());
  panel.addEventListener('click', (e) => {
    if (e.target === panel) panel.close();
  });
  panel.addEventListener('close', () => {
    if (panel.open) return;
    run++;
    pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('pagehide', pause);
}
