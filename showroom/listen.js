// One clock drives the audio, the pressed key, the stylus and the offer.
// The two performances come from the signed sale, including missed beats.
import { BEAT, KEYS, LENGTH, offerTrail } from '../shared/rules.js';
import { noteName, pitch } from '../audio/score.js';
import { controlForKey } from '../web/take.js';
import { icon } from '../web/ui.js';
import { wireDeck, cueLabel, reflectFader, adjustFader } from '../web/turntable.js';
import { followGroove } from '../web/arm.js';

export function mixOffers(data) {
  const { second, minimum, pass, buyer } = data;
  const trail = (notes, assist) =>
    offerTrail(second.ask, minimum, assist, notes).map((beat) => beat.amount);
  return { pass: trail(pass, 0), buyer: trail(buyer, 0), b: trail(buyer, second.score) };
}

const duration = LENGTH / 1000;
const mixes = ['a', 'pass', 'buyer', 'b'];

export function listeningRoom({ deck, data, $, all, text, en, mark, price, stopTiming }) {
  const record = { ...data.record, lanes: data.lanes };
  const paths = mixOffers(data);
  const art = $('.hero-art');
  const arm = art.querySelector('.pickup');
  const listen = $('#listen');
  const scrub = $('#position');
  const mute = $('#mute');
  const keys = all('[data-key]');
  const tracks = Object.fromEntries(mixes.map((name) => [name, $('#sample-' + name)]));
  // Some engines fetch every WAV even with preload="none". Attach the
  // source on play and keep a seek made before metadata in our own clock.
  const cue = new WeakMap();
  const secondsOf = (track) => cue.get(track) ?? track.currentTime;
  function seek(track, at) {
    if (track.readyState === 0) cue.set(track, at);
    else {
      cue.delete(track);
      track.currentTime = at;
    }
  }
  const { prefs } = deck;
  let side = 'a',
    frame = 0,
    last = -1,
    token = 0,
    hintTimer = 0;
  const bars = data.lanes.map((lane, i) => {
    const bar = document.createElement('i');
    bar.style.cssText =
      '--lane:var(--lane' + lane + ');--level:' + (32 + lane * 15 + ((i * 7) % 4) * 5) + '%';
    $('.pulses').append(bar);
    const mini = bar.cloneNode();
    mini.style.height = 6 + lane * 4 + 'px';
    $('.preview-score').append(mini);
    return [bar, mini];
  });
  const label = (el, value) => el.setAttribute('aria-label', value);
  const drive = (name) => art.querySelector('[data-drive="' + name + '"]');
  const description = () =>
    ({
      a: en('Side A', 'Sisi A'),
      pass: en('First player', 'Pemain 1'),
      buyer: en('Buyer solo', 'Pembeli solo'),
      b: en('Side B', 'Sisi B'),
    })[side];

  function position() {
    const track = tracks[side];
    const seconds = Math.max(0, Math.min(duration, secondsOf(track) || 0));
    const index = Math.min(31, Math.floor((seconds * 1000) / BEAT));
    const started = seconds > 0;
    const lane = data.lanes[index];
    scrub.valueAsNumber = seconds;
    if (index !== last || started !== (scrub.dataset.started === 'true')) {
      scrub.dataset.started = String(started);
      last = index;
      const tone = KEYS[lane] + ' · ' + noteName(pitch(record.asset, index, lane));
      const beat = en('Beat ', 'Ketukan ') + (index + 1);
      const amount =
        side === 'a'
          ? (record.prices[index] / 1e8).toLocaleString(en('en-US', 'id-ID'), {
              style: 'currency',
              currency: 'USD',
              minimumFractionDigits: 4,
              maximumFractionDigits: 4,
            })
          : price(paths[side][started ? index + 1 : 0]);
      const title =
        side === 'a'
          ? 'SOL · ' + tone
          : side === 'pass'
            ? en('Player 1’s offer', 'Tawaran pemain 1')
            : side === 'buyer'
              ? en('If playing solo', 'Jika main solo')
              : en('Buyer’s offer', 'Tawaran pembeli');
      text('#readout-title', title);
      text('#readout-value', amount);
      scrub.setAttribute('aria-valuetext', [description(), beat, tone, amount].join(', '));
      text('#seconds', '0:' + String(Math.floor(seconds)).padStart(2, '0'));
      keys.forEach((key, i) => key.classList.toggle('key-on', !track.paused && i === lane));
      for (const [i, pair] of bars.entries()) {
        for (const el of pair) {
          el.classList.toggle('on', started && i <= index);
          el.classList.toggle('now', started && i === index);
        }
      }
      followGroove(arm, (index + 1) / 32);
    }
    if (!track.paused) frame = requestAnimationFrame(position);
  }

  function refresh() {
    const track = tracks[side];
    const running = !track.paused;
    const verb = running ? en('Pause', 'Jeda') : en('Play', 'Putar');
    const name = verb + ' Afterglow · ' + description();
    label(listen, name);
    label(drive('listen'), name);
    text('#preview-label', verb + ' ' + description());
    text('[data-disc-side]', side === 'pass' ? '1' : side === 'buyer' ? '2' : side.toUpperCase());
    listen.querySelector('use').setAttribute('href', running ? '#bars' : '#triangle');
    art.classList.toggle('is-cued', running || secondsOf(track) > 0);
    art.classList.toggle('is-playing', running);
    $('.listening').classList.toggle('playing', running);
    mark('side', side);
    cancelAnimationFrame(frame);
    last = -1;
    position();
    cueLabel(arm, secondsOf(track));
  }

  function updateMix() {
    text(
      '#cue',
      {
        a: en(
          '32 SOL prices set the melody. The seller asked 128 credits and set a minimum of 64.',
          '32 harga SOL menentukan melodi. Penjual meminta 128 kredit dengan batas bawah 64.',
        ),
        pass: en(
          'The first player earned an offer of 88. They passed, leaving half their 40-credit discount for the buyer.',
          'Pemain pertama mendapat tawaran 88 lalu melepasnya. Separuh dari diskon 40 kredit diteruskan ke pembeli.',
        ),
        buyer: en(
          `With the same notes and no helper, the buyer would pay ${price(paths.buyer.at(-1))}. Switch to the duet to hear the helper and see the actual ${price(data.second.total)} sale.`,
          `Dengan nada yang sama tanpa bantuan, pembeli akan membayar ${price(paths.buyer.at(-1))}. Pilih duet untuk mendengar pemain pertama dan melihat harga jual sebenarnya, ${price(data.second.total)}.`,
        ),
        b: en(
          'The buyer started at 108 and played it down to 86. The seller received 85, the first player earned 1 and both kept the duet.',
          'Pembeli mulai dari 108 dan menawar hingga 86. Penjual menerima 85, pemain pertama mendapat 1 dan keduanya menyimpan duet.',
        ),
      }[side],
    );
    refresh();
  }
  function pause() {
    stopTiming();
    token++;
    for (const track of Object.values(tracks)) if (!track.paused) track.pause();
    deck.stopCues();
    refresh();
  }
  function begin() {
    stopTiming();
    const track = tracks[side];
    const id = ++token;
    if (!track.hasAttribute('src')) track.src = track.dataset.clip;
    if (track.ended || secondsOf(track) >= duration) seek(track, 0);
    text('#audio-alert', '');
    track
      .play()
      .then(() => {
        if (id === token) refresh();
      })
      .catch(() => {
        if (id !== token) return;
        refresh();
        text(
          '#audio-alert',
          en(
            'Audio unavailable. Try the WAV files below.',
            'Audio tidak tersedia. Coba berkas WAV di bawah.',
          ),
        );
      });
  }
  function toggle() {
    if (tracks[side].paused) begin();
    else pause();
  }
  function select(name) {
    if (side === name) return toggle();
    const previous = tracks[side];
    const at = previous.ended || secondsOf(previous) >= duration ? 0 : secondsOf(previous);
    pause();
    side = name;
    seek(tracks[side], at);
    updateMix();
    begin();
  }
  function volume() {
    reflectFader(art, prefs);
    deck.configure();
    for (const track of Object.values(tracks)) {
      track.muted = prefs.silent;
      track.volume = deck.volume;
    }
    const action = prefs.silent
      ? en('Turn sound on', 'Nyalakan suara')
      : en('Mute sound', 'Matikan suara');
    label(mute, action);
    label(drive('sound'), action);
    drive('sound').title = action;
    mute.innerHTML = icon(prefs.silent ? 'muted' : 'volume', 19);
  }
  function sound() {
    prefs.silent = !prefs.silent;
    volume();
  }
  wireDeck(art, {
    listen: toggle,
    sound,
    seek: () => scrub,
    cycle: (delta) => select(mixes[(mixes.indexOf(side) + delta + mixes.length) % mixes.length]),
    enabled: () => !$('dialog[open]'),
  });
  $('[data-fader]').addEventListener('input', (event) => {
    adjustFader(prefs, event.target.valueAsNumber);
    volume();
  });
  for (const track of Object.values(tracks)) {
    track.addEventListener('loadedmetadata', () => {
      if (cue.has(track)) seek(track, cue.get(track));
    });
    for (const event of ['ended', 'pause', 'loadedmetadata', 'seeking']) {
      track.addEventListener(event, () => {
        if (track === tracks[side]) refresh();
      });
    }
  }
  mute.addEventListener('click', sound);
  listen.addEventListener('click', toggle);
  $('#preview-track').addEventListener('click', toggle);
  scrub.addEventListener('input', () => {
    seek(tracks[side], scrub.valueAsNumber);
    refresh();
  });
  for (const button of all('[data-side]'))
    button.addEventListener('click', () => select(button.dataset.side));

  const prompt = () => text('#try-keys', en('Try the keys', 'Coba tombol'));
  function strike(lane) {
    stopTiming();
    const key = keys[lane];
    const beat = Math.max(0, last);
    key.classList.add('pressed');
    clearTimeout(key.rebound);
    key.rebound = setTimeout(() => key.classList.remove('pressed'), 145);
    const tone = noteName(pitch(record.asset, beat, lane));
    text('#try-keys', KEYS[lane] + ' · ' + tone);
    clearTimeout(hintTimer);
    hintTimer = setTimeout(prompt, 1550);
    try {
      deck.note(record, beat, lane);
    } catch {
      text('#try-keys', en('Sound unavailable', 'Tanpa suara'));
    }
  }
  keys.forEach((button, i) => button.addEventListener('click', () => strike(i)));
  document.addEventListener('keydown', (event) => {
    if (
      event.defaultPrevented ||
      event.repeat ||
      $('dialog[open]') ||
      event.target.matches('input,textarea,select,[contenteditable]')
    )
      return;
    const lane = controlForKey(event);
    if (lane < 0 || $('.hero').getBoundingClientRect().bottom <= 0) return;
    event.preventDefault();
    strike(lane);
  });
  function translate() {
    prompt();
    label(drive('previous-record'), en('Previous mix', 'Versi sebelumnya'));
    label(drive('next-record'), en('Next mix', 'Versi selanjutnya'));
    label($('[data-fader]'), en('Deck volume', 'Volume pemutar'));
    $('.fader').title = en('Deck volume', 'Volume pemutar');
    $('.sleeve img').alt = en('Afterglow record sleeve', 'Sampul piringan Afterglow');
    for (const [i, key] of keys.entries()) label(key, en('Play ', 'Mainkan ') + KEYS[i]);
    text('#start-price', price(data.second.ask));
    text('#pass-price', price(data.second.offer));
    text('#solo-price', price(paths.buyer.at(-1)));
    text('#paid-price', price(data.second.total));
    volume();
    updateMix();
  }
  window.addEventListener('pagehide', pause);
  return { pause, translate, sound };
}
