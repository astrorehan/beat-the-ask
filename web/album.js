import { albumScore, fullRecord, guestSpots, playAlbum, playerCue } from '../audio/album.js';
import { ALBUM_SECONDS } from '../audio/library.js';
import { arrangement, playableAlbum } from '../audio/catalog.js';
import { position } from '../audio/playback.js';
import { waveBytes } from '../audio/wav.js';
import { ASSETS } from '../shared/rules.js';
import { esc, icon, marketIcon, pad, skin, sleeve, vinyl } from './ui.js';
import { peaks, waveform } from './player.js';
import { filename } from './music-files.js';
import { saveBlob } from './pieces.js';
import { mixer, mixName, musicianRows } from './album-mix.js';
import { KEYSKIN } from './market.js';

const stamp = (t) => Math.floor(t / 60) + ':' + pad(Math.floor(t % 60), 2);
const chapter = (time, name) => `<button type="button" data-cue="${time}">
  <span>${icon('play', 12)}${stamp(time)}</span><b>${name}</b></button>`;

function chapters(track, score, labels) {
  const first = !!score.backing,
    lead = !!score.lead;
  if (!first && !lead)
    return [
      [0, 'Intro'],
      [32, track.feature],
      [64, 'Break'],
      [96, 'Finale'],
    ];
  return [
    [32, 'Market'],
    ...(first ? [[48, labels.backing]] : []),
    ...(lead ? [[80, labels.lead]] : []),
    [96, first && lead ? 'Duet' : 'Finale'],
  ];
}
function markup(record, operator, track, score, labels) {
  const marks = chapters(track, score, labels);
  const withGuests = !!(score.lead || score.backing);
  return `<section class="album-print">
    <header>
      <span>${icon('record', 18)} BTA ${pad(record.serial)} <i></i> Full song</span>
      <div>
        <button class="album-icon" type="button" data-lp="mute" aria-label="Mute sound"></button>
        <button class="album-icon" type="button" data-lp="close" aria-label="Close full song">${icon('x', 21)}</button>
      </div>
    </header>
    <div class="album-main">
      <div class="album-jacket" aria-hidden="true">
        <div class="on-deck">${vinyl(record)}<div class="sleeve">${sleeve(record, operator, { hi: true })}</div></div>
      </div>
      <div class="album-liner">
        <div class="album-source">${marketIcon(record.asset, 16)}${ASSETS[record.asset]}/USD <i></i> ${track.style}</div>
        <h2 id="album-title" style="--letters:${Math.max(9, record.title.length)}">${esc(record.title)}</h2>
        <div class="album-version" aria-live="polite" aria-atomic="true"></div>
        ${musicianRows(track, score, labels)}
      </div>
    </div>
    <div class="album-panel">
      <div class="album-status">
        <p data-heading role="status">${track.generated ? 'Arranging your song…' : 'Loading the full song…'}</p>
        ${withGuests ? `<button type="button" data-lp="parts" disabled aria-pressed="true">${icon('meter', 16)} <span>Players on</span></button>` : ''}
      </div>
      <div class="album-controls">
        <button type="button" data-lp="toggle" class="album-start" aria-label="Play full song" disabled>${icon('play', 23)}</button>
        <span data-elapsed aria-hidden="true">0:00</span>
        <div class="album-wave">
          <div class="album-amps" aria-hidden="true"></div><div class="album-amps album-elapsed" aria-hidden="true"></div>
          <input type="range" min="0" max="128" value="0" step="0.1" data-lp="seek" aria-label="Seek in full song" disabled>
        </div>
        <span aria-hidden="true">2:08</span>
      </div>
      <div class="album-sections" role="group" aria-label="Play from a section">${marks.map(([t, label]) => chapter(t, label)).join('')}</div>
      <footer>
        <p data-explain>${withGuests ? 'Hear the players at the marked times.' : 'The same 32 prices inspired the full arrangement.'}</p>
        <button type="button" data-lp="save" disabled>${icon('download', 16)} Save WAV</button>
      </footer>
    </div>
  </section>`;
}

// Each dialog owns a single decode and a single transport. Its audio can
// never replace a recording, place a bid or keep a reservation open.
export function openAlbum({
  deck,
  record,
  operator,
  score = albumScore(record),
  story,
  loadStory,
  terms,
  roles,
  spotlight = false,
  practice = false,
  mute,
  at = 0,
  autoplay = true,
}) {
  if (document.querySelector('.album-sheet[open]')) return;
  const track = arrangement(score);
  if (!playableAlbum(score, deck.cache.library))
    throw Error('The full song is not available in this copy.');
  const labels = roles ?? {
    backing: story?.first ? 'Helper' : 'Player 1',
    lead: story ? 'Buyer' : score.backing ? 'Player 2' : 'Lead',
  };
  const guests = guestSpots(score);
  const panel = document.createElement('dialog');
  panel.className = 'album-sheet';
  panel.setAttribute('aria-labelledby', 'album-title');
  panel.setAttribute('style', skin(record.artwork));
  panel.innerHTML = markup(record, operator, track, score, labels);
  const resold = story && record.sale?.when !== story.sale.when;
  const mix = mixer(panel, score, { story, terms, practice, resold });
  const $ = (s) => panel.querySelector(s);
  const control = (name) => $('[data-lp="' + name + '"]');
  const seek = control('seek'),
    toggle = control('toggle'),
    save = control('save');
  const heading = $('[data-heading]'),
    elapsed = $('[data-elapsed]'),
    wave = $('.album-wave');
  const hint = $('[data-explain]');
  const cues = Array.from(panel.querySelectorAll('[data-cue]'));
  const request = new AbortController();
  let album,
    part,
    frame,
    offset = spotlight ? playerCue(score) : at,
    last = -1,
    stopped = false,
    loading = true;
  const time = () => (part ? position(part, deck.outputNow()) : offset);
  const headings = [
    'Intro',
    'Groove',
    track.feature,
    score.backing ? labels.backing : 'Instrumental',
    'Break',
    score.lead ? labels.lead : 'Solo',
    guests.length ? (score.backing && score.lead ? 'Duet' : 'Finale') : 'Finale',
    'Outro',
  ];
  function controls() {
    const label = part ? 'Pause full song' : 'Play full song';
    toggle.setAttribute('aria-label', label);
    toggle.innerHTML = icon(part ? 'pause' : 'play', 23);
    panel.classList.toggle('is-playing', !!part);
    const muted = !deck.volume;
    const muteButton = control('mute');
    muteButton.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sound');
    muteButton.innerHTML = icon(muted ? 'muted' : 'volume', 20);
  }
  function refresh() {
    const t = time();
    const scene = Math.min(7, Math.floor(t / 16));
    mix.follow(scene, t);
    if (seek.valueAsNumber !== Math.round(t * 10) / 10) seek.valueAsNumber = t;
    wave.style.setProperty('--progress', Math.min(100, (t / ALBUM_SECONDS) * 100) + '%');
    const clock = stamp(t);
    if (last !== scene) {
      last = scene;
      const spot = guests.find((x) => x.start === scene * 16);
      const events = spot?.events.filter((note) => mix.active[note.second ? 'backing' : 'lead']);
      let text = headings[scene];
      if (spot && !events.length) text = 'Band only';
      else if (
        scene === 6 &&
        events?.length &&
        score.backing &&
        score.lead &&
        (!mix.active.backing || !mix.active.lead)
      )
        text = mix.active.backing ? labels.backing : labels.lead;
      heading.textContent = pad(scene + 1, 2) + ' / 08  ·  ' + text;
      for (const cue of cues) {
        if (Number(cue.dataset.cue) === scene * 16) cue.setAttribute('aria-current', 'true');
        else cue.removeAttribute('aria-current');
      }
      if (guests.length) {
        hint.textContent = spot
          ? events.length
            ? events.length +
              (events.length === 1 ? ' played note' : ' played notes') +
              ' in this section.'
            : 'Players muted for this section.'
          : 'Jump to ' +
            stamp(guests.at(-1).start) +
            (guests.length === 3 ? ' to mix the duet.' : ' to hear the performance.');
      }
    }
    if (elapsed.textContent !== clock || seek.dataset.section !== heading.textContent) {
      elapsed.textContent = clock;
      seek.dataset.section = heading.textContent;
      seek.setAttribute('aria-valuetext', clock + ' of 2:08, ' + heading.textContent);
    }
  }
  function draw() {
    if (!part || stopped) return;
    refresh();
    frame = requestAnimationFrame(draw);
  }
  function pause() {
    offset = time();
    part?.stop();
    part = null;
    cancelAnimationFrame(frame);
    controls();
  }
  function play(t) {
    if (!album || stopped) return;
    offset = t >= ALBUM_SECONDS - 0.006 ? 0 : Math.max(0, t);
    const prev = part;
    part = playAlbum(deck, album, offset, mix.active, () => {
      part = null;
      offset = 0;
      cancelAnimationFrame(frame);
      controls();
      refresh();
    });
    prev?.stop();
    cancelAnimationFrame(frame);
    controls();
    draw();
  }
  function close() {
    if (stopped) return;
    stopped = true;
    request.abort();
    pause();
    album = null;
    if (panel.open) panel.close();
    panel.remove();
  }
  function fail(error) {
    if (stopped) return;
    pause();
    heading.textContent = 'Can’t play this song.';
    hint.textContent = error?.message || 'Close this player to try again.';
  }
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  panel.addEventListener('close', close);
  panel.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
    if (!loading && e.code === 'Space' && e.target === seek && !e.repeat) {
      e.preventDefault();
      if (part) pause();
      else play(offset);
    }
  });
  panel.addEventListener('click', (e) => {
    e.stopPropagation();
    if (outside && e.target === panel) return close();
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    try {
      if (b.dataset.cue !== undefined) {
        offset = Number(b.dataset.cue);
        if (!loading) play(offset);
        return;
      }
      if (b.dataset.musician || b.dataset.lp === 'parts') {
        mix.toggle(b.dataset.musician);
        part?.players(mix.active);
        last = -1;
        refresh();
        return;
      }
      switch (b.dataset.lp) {
        case 'close':
          return close();
        case 'mute':
          mute();
          return controls();
        case 'toggle':
          return part ? pause() : play(offset);
        case 'save': {
          save.disabled = true;
          try {
            const data = waveBytes(
              album.base,
              album.layers.filter(({ voice }) => mix.active[voice]),
            );
            const suffix = (practice ? 'Practice-' : '') + mixName(mix.active).replace(' ', '-');
            saveBlob(
              new Blob([data], { type: 'audio/wav' }),
              filename(record) + '-Full-' + suffix + '.wav',
            );
          } finally {
            save.disabled = false;
          }
        }
      }
    } catch (error) {
      fail(error);
    }
  });
  let outside = false;
  panel.addEventListener('pointerdown', (e) => {
    outside = e.target === panel;
  });
  panel.addEventListener('pointercancel', () => {
    outside = false;
  });
  seek.addEventListener('input', (e) => {
    e.stopPropagation();
    offset = seek.valueAsNumber;
    if (part) play(offset);
    else refresh();
  });
  // Restore native focus and stop any delayed sources before another
  // listening copy, practice turn or browser page can take over.
  window.addEventListener('pagehide', close, { signal: request.signal });
  document.body.append(panel);
  controls();
  panel.showModal();
  // Store receipts may arrive after a seek or mute. Keep the song
  // playable with neutral labels until the precise purchase is verified.
  if (loadStory && !story && !practice && score.lead && score.backing)
    loadStory()
      .then((verified) => {
        if (!stopped && verified) mix.link(verified);
      })
      .catch(() => {});
  try {
    deck.stopCues();
    if (autoplay) deck.ensure();
    fullRecord(deck.cache, score, request.signal)
      .then((result) => {
        if (stopped) return;
        album = result;
        const bars = waveform(peaks(album.base, 144));
        for (const el of panel.querySelectorAll('.album-amps')) el.innerHTML = bars;
        for (const spot of guests) {
          const marker = document.createElement('i');
          marker.className = 'album-spot';
          marker.setAttribute('aria-hidden', 'true');
          marker.style.left = (spot.start / ALBUM_SECONDS) * 100 + '%';
          marker.style.background = KEYSKIN[spot.start === 48 ? 1 : spot.start === 80 ? 3 : 2];
          wave.prepend(marker);
        }
        loading = false;
        save.disabled = seek.disabled = toggle.disabled = false;
        mix.enable();
        if (autoplay) play(offset);
        else refresh();
      })
      .catch(fail);
  } catch (error) {
    fail(error);
  }
}
