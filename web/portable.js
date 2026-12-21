import { recordCard, shareCard } from './social.js';
import { signedTarget, practiceBase } from './card-data.js';
import { BeatComparison, coachPanel, reviewRound } from './coach.js';
// Everything used here is packaged into the downloaded record. No wallet,
// network, service worker or storage permission is necessary.
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex } from '@noble/hashes/utils';
import { from64 } from '../shared/consent.js';
import { isSampleSale, isDevnetSale, samples } from '../shared/samples.js';
import { openMusicFile } from './sleeve-file.js';
import { openEdition } from './edition.js';
import { bindAudit } from './audit-view.js';
import { bindPriceNotes, explainPrice } from './market.js';
import { openAlbum } from './album.js';
import { playableAlbum } from '../audio/catalog.js';
import { Deck, position } from '../audio/playback.js';
import { soundData, soloPart } from '../audio/score.js';
import { buyerMix, mixStart } from './duet.js';
import { action, artSource, wordmark, clip, esc, icon, pad, skin, songButton } from './ui.js';
import { credits as creditAmount, review } from '../shared/rules.js';
import { attr, saveBlob } from './pieces.js';
import { gradeStrip, precise } from './market.js';
import { recordFace, raceCard } from './listening-view.js';
import { followGroove } from './arm.js';
import { peaks, waveform } from './player.js';
import { downloadMusic, filename } from './music-files.js';
import { Jam } from './jam.js';
import { controlForKey } from './take.js';
import { responsePart, responseAt } from './harmony.js';
import { SaleReplay, challengeFor, challengeResult } from './story.js';
import { RaceReplay } from './race-replay.js';
import { readChallenge } from './challenge.js';
import { printChallenge } from './challenge-print.js';
import { loadPackedArt } from './packed-art.js';
import { copyPractice, practiceShare } from './practice-share.js';

const $ = (s) => document.querySelector(s);
loadPackedArt($('#player-style'));
const copy = $('#copy');
const toast = $('#toast');
// Only a same-origin embedding can supply settings. A downloaded file
// stands on its own without reading the browser's storage.
const host = window.frameElement?.dataset;
const volume = Number(host?.volume);
const prefs = {
  volume: Number.isInteger(volume) && volume >= 0 && volume <= 100 ? volume : 88,
  silent: host?.silent === 'true' || volume === 0,
  captions: host?.captions !== 'false',
  reduce: host?.reduce === 'true',
};
document.documentElement.classList.toggle('reduce-motion', prefs.reduce);
const deck = new Deck(prefs);
const time = (seconds) => '0:' + pad(Math.max(0, Math.min(16, Math.floor(seconds))), 2);
let timer;
function report(message, bad = true) {
  clearTimeout(timer);
  toast.hidden = false;
  toast.innerHTML = icon(bad ? 'info' : 'check', 19) + '<span>' + esc(message) + '</span>';
  timer = setTimeout(() => {
    toast.hidden = true;
  }, 4400);
}
function setMute() {
  prefs.silent = !prefs.silent;
  if (!prefs.silent && !prefs.volume) prefs.volume = 80;
  deck.configure();
  const e = $('[data-do=quiet]');
  const label = prefs.silent ? 'Turn sound on' : 'Mute sound';
  e.innerHTML = icon(prefs.silent ? 'muted' : 'volume', 21);
  e.title = label;
  e.setAttribute('aria-label', label);
  return prefs.silent;
}
const names = {
  a: 'Side A',
  pass: 'Pass',
  buyer: 'Buyer solo',
  b: 'Side B',
  assist: 'Assist',
  friend: 'Challenge',
  jam: 'My jam',
};
class Player {
  constructor(data, checked) {
    const { r } = checked;
    this.events = new AbortController();
    this.r = r;
    this.comparison = new BeatComparison(deck);
    this.checked = checked;
    this.edition = data.edition;
    this.cover = data.cover;
    this.rival = checked.rival;
    this.side = this.rival ? 'friend' : r.lead.points ? 'b' : r.assist.points ? 'assist' : 'a';
    this.offset = 0;
    this.frame = 0;
    this.token = 0;
    this.loop = false;
    copy.innerHTML = recordFace(data, checked, prefs.silent);
    if (signedTarget(checked, data.edition.links))
      copy
        .querySelector('.copy-saves')
        ?.insertAdjacentHTML(
          'beforeend',
          `<button type="button" data-do="record-card" class="btn outline card-launch">${icon('share', 18)} Share playable card</button>`,
        );
    const full = copy.querySelector('[data-do=full-record]');
    this.hasAlbum = full && playableAlbum(r, deck.cache.library);
    if (full && !this.hasAlbum) {
      full.replaceWith('120 BPM');
    }
    this.replay = checked.story ? new SaleReplay(checked, this.edition.links, copy) : null;
    this.sequence = false;
    this.jam = new Jam({
      stage: $('#stage'),
      copy,
      deck,
      record: r,
      operator: data.edition.source.operator,
      report,
      setMute,
      onFinish: (result) => this.finish(result),
      signal: this.events.signal,
    });
    this.seek = $('#seek');
    this.wave = this.seek.parentElement;
    this.wave.classList.add('pending');
    this.arm = $('.copy-art .pickup');
    this.keys = Array.from(copy.querySelectorAll('.keys-demo button'));
    this.clock = $('[data-clock]');
    this.pattern = $('.copy-pattern');
    this.needle = $('.copy-needle');
    this.playhead = $('#playhead');
    this.setup();
    this.render();
    this.position();
    this.prepareWave();
  }
  get partner() {
    return this.r.assist.points ? this.r.assist : this.r.lead.points ? this.r.lead : null;
  }
  get seconds() {
    return this.part ? position(this.part, deck.outputNow()) : this.offset;
  }
  get data() {
    return soloPart(this.arrangement, this.solo);
  }
  get arrangement() {
    if (this.side === 'jam') return this.latest.score;
    if (this.side === 'friend')
      return {
        ...soundData(this.r, 'a'),
        lead: this.rival.notes,
        backing: this.r.backing.points ? this.r.backing.notes : null,
      };
    if (this.side === 'pass') return soundData({ ...this.r, assist: this.r.backing }, 'assist');
    if (this.side === 'buyer') return buyerMix(this.r);
    return soundData(this.r, this.side);
  }
  render() {
    const { r, side, latest } = this;
    this.solo = '';
    const available = Object.keys(names).filter(
      (k) =>
        k === 'a' ||
        (k === 'b' && r.lead.points) ||
        (k === 'assist' && r.assist.points) ||
        (k === 'friend' && this.rival) ||
        (k === 'jam' && latest) ||
        ((k === 'pass' || k === 'buyer') && this.checked.story?.first),
    );
    const holder = $('[data-sides]');
    const oldFocus = holder.contains(document.activeElement);
    const story = this.checked.story;
    const comparison = story?.first && {
      a: ['Market', story.ask, 'Side A · Market, asking price'],
      pass: ['Pass', story.quote.publicPrice, 'Helper’s part, next asking price'],
      buyer: [
        'If solo',
        this.replay.road.buyer.at(-1).amount,
        'Buyer without helper, hypothetical price',
      ],
      b: ['Duet', story.quote.total, 'Side B · Recorded duet, buyer paid'],
    };
    const choice = (key) => {
      const option = comparison?.[key];
      if (!option) return names[key];
      const [label, amount, detail] = option;
      return `<span>${label}</span><b>${creditAmount(amount)} cr</b><span class="sr-only"> · ${detail}</span>`;
    };
    holder.classList.toggle('compare-sides', !!comparison);
    holder.innerHTML = available
      .map((k) =>
        action(
          'side',
          choice(k),
          'copy-side',
          attr('side', k) + ' aria-pressed="' + (k === side) + '"',
        ),
      )
      .join('');
    if (oldFocus) holder.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    const descriptions = {
      a: '32 prices wrote the melody. Every shape below is one beat.',
      pass: 'Hear the performance that lowered the starting price.',
      buyer: 'The same buyer’s notes without the helper. This price is hypothetical.',
      b: r.backing.points
        ? 'Two players on one pressing. Switch to Side A to hear what they added.'
        : 'A player added a new part. Switch to Side A for the original melody.',
      assist: 'A player left this performance for the next buyer.',
      friend: 'Hear the unsigned challenge. Side B still holds the original sale.',
      jam: 'Your unsigned practice take. Save the audio or MIDI before closing the file.',
    };
    $('[data-subtitle]').textContent = descriptions[side];
    $('[data-subtitle]').hidden = !!this.replay?.road[side];
    $('[data-invite]').textContent = this.partner
      ? 'Try the keys as you listen. Start a jam to record a new part with the other player.'
      : 'Try the keys as you listen. Play the 16-second track to make your own Side B.';
    $('[data-disc-side]').textContent = side === 'a' ? 'A' : 'B';
    const show = (name, notes, by = '', part = 'lead') =>
      notes
        ? `<div class="voice-row" data-voice="${part}"><div class="copy-title">
      <span><b>${name}</b> ${by ? esc(clip(by, 4)) : ''}</span>
      <span>${review(notes).points} / 64</span></div>${gradeStrip(notes, r.lanes)}</div>`
        : '';
    const voices = this.arrangement;
    const leadName =
      side === 'jam' ? 'You' : side === 'friend' ? 'Friend' : this.checked.story ? 'Buyer' : 'Lead';
    const replyName =
      side === 'assist'
        ? 'Assist'
        : (side === 'pass' ||
              side === 'friend' ||
              side === 'b' ||
              (side === 'jam' && latest?.challenge)) &&
            this.checked.story?.first
          ? 'Helper'
          : 'Reply';
    this.parts = {
      '': 'Full mix',
      rhythm: 'Rhythm',
      market: 'Market',
      ...(voices.lead ? { lead: leadName } : {}),
      ...(voices.backing ? { reply: replyName } : {}),
    };
    $('[data-parts]').innerHTML = Object.entries(this.parts)
      .map(([stem, label]) =>
        action(
          'solo',
          icon('play', 14) + label,
          'part-button',
          attr('stem', stem) + ' aria-pressed="false"',
        ),
      )
      .join('');
    const lead = side === 'b' || side === 'buyer' ? r.lead.player : '';
    const other =
      side === 'b' || side === 'friend' || side === 'pass'
        ? r.backing.player
        : side === 'jam'
          ? this.latest.partner?.player
          : this.partner?.player;
    $('[data-voices]').innerHTML =
      show(leadName, voices.lead, lead) + show(replyName, voices.backing, other, 'reply');
    this.voices = [...copy.querySelectorAll('.voice-row')].map((row) => {
      const second = row.dataset.voice === 'reply';
      return {
        row,
        second,
        events: responsePart(r, second ? voices.backing : voices.lead, second),
        cells: [...row.querySelectorAll('.grade-strip i')],
        index: -1,
      };
    });
    this.showControls();
  }
  setup() {
    const { signal } = this.events;
    bindAudit(copy, signal);
    bindPriceNotes(copy, signal);
    copy.addEventListener(
      'click',
      (e) => {
        const el = e.target.closest('[data-do]');
        if (el && !el.disabled) this.action(el).catch((e) => report(e.message));
      },
      { signal },
    );
    this.seek.addEventListener('input', () => this.seekTo(this.seek.valueAsNumber), { signal });
    this.playhead.addEventListener(
      'input',
      () => {
        const note = this.playhead.valueAsNumber;
        this.seekTo(note * 0.5);
        if (!this.part)
          try {
            deck.note(this.r, note);
          } catch {}
      },
      { signal },
    );
    document.addEventListener(
      'keydown',
      (e) => {
        if (
          this.jam.active ||
          this.replay?.proof?.dialog.open ||
          e.repeat ||
          e.isComposing ||
          e.ctrlKey ||
          e.altKey ||
          e.metaKey
        )
          return;
        const lane = controlForKey(e);
        if (lane >= 0) {
          e.preventDefault();
          this.keys[lane].click();
          return;
        }
        if (e.code === 'Space' && (e.target === document.body || e.target === copy)) {
          e.preventDefault();
          this.toggle().catch((e) => report(e.message));
        }
      },
      { signal },
    );
  }
  dispose() {
    this.jam.close();
    this.pause();
    this.events.abort();
  }
  showControls() {
    const on = !!this.part;
    $('.copy-art').classList.toggle('is-playing', on);
    const play = $('[data-do=toggle]');
    const title = this.busy ? 'Cancel' : on ? 'Pause' : 'Play';
    play.innerHTML = this.busy ? '<span class="loader"></span>' : icon(on ? 'pause' : 'play', 23);
    play.setAttribute('aria-label', title);
    play.title = title;
    this.partControls(on);
    this.raceReplay?.playback(this.side === 'jam' && on, this.side === 'jam' && this.busy);
    $('[data-do=loop]').setAttribute('aria-pressed', String(this.loop));
    this.replay?.show(this.side, this.seconds, on, this.sequence);
  }
  partControls(on) {
    const label = this.parts[this.solo];
    $('.solo-now').hidden = !this.solo;
    $('.solo-now span').textContent = 'Solo · ' + label;
    $('[data-mix-label]').textContent = names[this.side] + (this.solo ? ' · ' + label : '');
    $('[data-part-label]').textContent = names[this.side] + ' · ' + label;
    for (const v of this.voices) {
      const focus = !this.solo || this.solo === v.row.dataset.voice;
      v.row.classList.toggle('quiet-part', !focus);
    }
    for (const button of copy.querySelectorAll('[data-stem]')) {
      const stem = button.dataset.stem;
      const active = stem === this.solo;
      button.setAttribute('aria-pressed', String(active));
      const playing = active && (on || this.busy);
      const action = playing ? (this.busy ? 'Cancel' : 'Pause') : 'Play';
      button.setAttribute('aria-label', action + ' ' + this.parts[stem]);
      button.innerHTML = icon(playing ? 'pause' : 'play', 14) + this.parts[stem];
    }
  }
  async audition(stem) {
    if (!Object.hasOwn(this.parts, stem)) return;
    if (stem === this.solo) return this.toggle();
    this.sequence = false;
    this.solo = stem;
    const data = this.data;
    // A short take may have just one note. When starting a stopped solo,
    // go to its first sounding beat. Exports always span all 32 beats.
    if (!this.part) {
      const voice = stem === 'reply' ? data.backing : stem === 'lead' ? data.lead : null;
      this.offset = voice ? Math.max(0, voice.findIndex(Boolean) * 0.5) : 0;
      this.position();
    }
    return this.play();
  }
  position() {
    const t = this.seconds;
    this.replay?.show(this.side, t, !!this.part, this.sequence);
    for (const v of this.voices) {
      const n = responseAt(v.events, t * 1000, v.second);
      if (n === v.index) continue;
      v.cells[v.index]?.classList.remove('response');
      v.index = n;
      if (v.events[n]) v.cells[n].classList.add('response');
    }
    const i = Math.min(31, Math.max(0, Math.floor(t * 2)));
    if (this.side === 'jam') this.raceReplay?.show(i + 1);
    this.seek.value = t;
    this.wave.style.setProperty('--played', ((t / 16) * 100).toFixed(2) + '%');
    this.needle.style.left = Math.min(99.78, (t / 16) * 100) + '%';
    if (i !== this.index) {
      this.index = i;
      followGroove(this.arm, (i + 1) / 32);
      this.keys.forEach((node, lane) => node.classList.toggle('note-now', this.r.lanes[i] === lane));
      this.playhead.value = i;
      explainPrice(copy, this.r, i);
      const quote = precise(this.r.prices[i]);
      this.playhead.setAttribute('aria-valuetext', 'Note ' + (i + 1) + ' at ' + quote);
      $('[data-price]').textContent = quote + ' · ' + pad(i + 1, 2) + '/32';
    }
    if (!this.seek.hasAttribute('aria-valuetext') || time(t) !== this.clock.textContent) {
      this.clock.textContent = time(t);
      this.seek.setAttribute('aria-valuetext', time(t) + ' of 0:16');
    }
  }
  draw = () => {
    if (!this.part) return;
    this.position();
    this.frame = requestAnimationFrame(this.draw);
  };
  paintWave(pcm) {
    if (this.wavePcm === pcm) return;
    this.wavePcm = pcm;
    this.wave.classList.remove('pending');
    const bars = waveform(peaks(pcm, 80));
    for (const layer of this.wave.querySelectorAll('.wave-bars')) layer.innerHTML = bars;
  }
  // Receipt and challenge links can skip the transport altogether.
  // Start its waveform render only if the listener stays on that view.
  prepareWave() {
    if (!window.IntersectionObserver) return this.warm();
    let pending;
    const visibility = new IntersectionObserver(([entry]) => {
      clearTimeout(pending);
      if (entry.isIntersecting)
        pending = setTimeout(() => {
          visibility.disconnect();
          if (!this.events.signal.aborted && !this.wavePcm) this.warm();
        }, 240);
    });
    this.events.signal.addEventListener(
      'abort',
      () => {
        clearTimeout(pending);
        visibility.disconnect();
      },
      { once: true },
    );
    visibility.observe(this.wave);
  }
  async warm() {
    const ticket = this.token;
    try {
      const pcm = await deck.cache.get(this.data);
      if (this.token === ticket && !this.events.signal.aborted) this.paintWave(pcm);
    } catch {}
  }
  pause() {
    this.comparison.stop();
    ++this.token;
    this.sequence = false;
    this.busy = false;
    if (this.part) {
      this.offset = this.seconds;
      this.part.stop();
      this.part = null;
    }
    cancelAnimationFrame(this.frame);
    this.position();
    this.showControls();
  }
  seekTo(where) {
    this.offset = where;
    if (this.part) this.start(this.pcm, where);
    this.position();
  }
  start(pcm, offset = 0, sync = false) {
    const previous = this.part;
    const part = deck.part(pcm, {
      loop: this.loop,
      fade: 0.019,
      ...mixStart(sync ? previous : null, deck.clock, offset),
      onend: () => {
        if (this.part !== part) return;
        this.part = null;
        this.offset = 0;
        if (this.sequence && this.side === 'pass') {
          this.side = 'b';
          this.render();
          this.play().catch((e) => report(e.message));
          return;
        }
        this.sequence = false;
        this.position();
        this.showControls();
        if (this.side === 'jam') this.raceReplay?.show(32);
      },
    });
    this.part = part;
    this.pcm = pcm;
    this.paintWave(pcm);
    previous?.stop(0.02);
    cancelAnimationFrame(this.frame);
    this.draw();
    this.showControls();
  }
  async play() {
    this.comparison.stop();
    const token = ++this.token;
    deck.ensure();
    this.busy = true;
    this.showControls();
    try {
      const pcm = await deck.cache.get(this.data);
      if (token !== this.token) return;
      this.busy = false;
      this.start(pcm, this.seconds, true);
    } finally {
      if (token === this.token) {
        this.busy = false;
        this.showControls();
      }
    }
  }
  async toggle() {
    if (this.busy || this.part) return this.pause();
    return this.play();
  }
  async switch(side) {
    this.comparison.stop();
    if (side === this.side && !this.solo) return;
    ++this.token;
    this.sequence = false;
    const playing = this.part || this.busy;
    this.side = side;
    this.render();
    this.position();
    if (playing) return this.play();
    this.warm();
  }
  async replaySale() {
    if (!this.replay) return;
    if (this.sequence) return this.pause();
    this.pause();
    this.loop = false;
    this.offset = 0;
    this.sequence = true;
    this.side = this.checked.story.first ? 'pass' : 'b';
    this.render();
    this.position();
    $('.copy-player').scrollIntoView({ block: 'nearest' });
    try {
      const started = this.play();
      if (this.side === 'pass') deck.cache.get(soundData(this.r, 'b')).catch(() => {});
      await started;
    } catch (err) {
      this.sequence = false;
      this.showControls();
      throw err;
    }
  }
  finish(result) {
    const { summary: s } = result;
    const panel = $('[data-outcome]');
    panel.hidden = false;
    panel.textContent = `${s.points}/64 · ${s.perfect} perfect · ${s.good} good · ${s.missed} missed`;
    const spotlight =
      s.points && this.hasAlbum
        ? songButton(this.r, {
            feature: result.score.backing ? 'duet' : 'part',
          })
        : '';
    $('.copy-jam [data-spotlight]')?.remove();
    if (!result.challenge && spotlight) panel.insertAdjacentHTML('afterend', spotlight);
    const race = $('[data-race-result]');
    this.raceReplay = null;
    this.cardEntry = null;
    $('[data-copy-tip]').textContent =
      result.challenge && s.points
        ? 'Scrub the chart to compare offers.'
        : this.checked.story
          ? 'Hit the notes to beat the price.'
          : 'Play a new take.';
    race.hidden = !result.challenge;
    race.replaceChildren();
    if (result.challenge) {
      const target = result.challenge;
      const comparison = challengeResult(this.checked.story, s.points, target);
      const practice = { ...target.base, run: { notes: result.score.lead, points: s.points } };
      const coaching = reviewRound(practice, { mode: 'player', goal: target.goal });
      this.lesson = { record: practice, coaching, score: result.score };
      race.innerHTML = raceCard(target, s, comparison) + coachPanel(practice, coaching);
      if (s.points) {
        race.querySelector('.race-message').insertAdjacentHTML('beforeend', spotlight);
        const base = practiceBase(target.base);
        if (base) {
          const entry = {
            record: { ...base, run: { points: s.points, notes: result.score.lead } },
            turn: target.base.assist.points ? 2 : 0,
          };
          this.cardEntry = entry;
          race.querySelector('.race-share').insertAdjacentHTML('beforeend', practiceShare(entry));
        }
        this.raceReplay = new RaceReplay(
          race,
          this.checked.story,
          target,
          result.score.lead,
          (beat) => this.reviewBeat(beat).catch((e) => report(e.message)),
        );
      }
    }
    if (!s.points) {
      if (result.challenge) {
        race.scrollIntoView({ block: 'nearest' });
        race.querySelector('button').focus({ preventScroll: true });
      }
      report('Try again to add a note to the track.', false);
      return;
    }
    this.latest = result;
    this.offset = 0;
    this.side = 'jam';
    this.render();
    this.position();
    $('.copy-player').scrollIntoView({ block: 'nearest' });
    if (result.challenge) {
      const focus = race.offsetHeight > innerHeight ? race.querySelector('.race-ticket') : race;
      focus.scrollIntoView({ block: 'nearest' });
    }
    (this.raceReplay?.toggle ?? $('[data-do=toggle]')).focus({ preventScroll: true });
    this.play().catch((e) => report(e.message));
  }
  async reviewBeat(beat) {
    const where = (beat - 1) * 0.5;
    if (this.side === 'jam') return this.seekTo(where);
    const resume = this.part || this.busy;
    this.pause();
    this.offset = where;
    await this.switch('jam');
    if (resume) await this.play();
  }
  challenge(rival = null) {
    if (!this.checked.story || this.jam.active) return;
    this.pause();
    const partner = this.r.backing.points ? this.r.backing : null;
    this.jam.open(partner, rival ?? challengeFor(this.checked.story, this.r));
  }
  playLong(spotlight = false, autoplay = true) {
    this.pause();
    const friend = !spotlight && this.side === 'friend';
    const practice = spotlight || this.side === 'jam' || friend;
    const score = spotlight ? this.latest.score : practice ? this.arrangement : undefined;
    const terms = friend ? this.rival.base : this.latest?.challenge?.base;
    return openAlbum({
      deck,
      record: this.r,
      operator: this.edition.source.operator,
      score,
      practice,
      spotlight,
      autoplay,
      story: practice ? undefined : this.checked.story,
      terms: practice ? terms : undefined,
      roles: practice
        ? { backing: terms ? 'Helper' : 'Partner', lead: friend ? 'Friend' : 'You' }
        : undefined,
      mute: setMute,
    });
  }
  async action(el) {
    const d = el.dataset;
    const proof = this.replay?.proof;
    switch (d.do) {
      case 'full-record':
        return this.playLong(el.hasAttribute('data-spotlight'));
      case 'inspect-sample': {
        if (!proof) return;
        this.pause();
        proof.open(d.sample, Number(d.beat));
        return;
      }
      case 'inspect-tap': {
        // Snapshot the visible tap before pausing. Paused playback snaps to
        // the beat grid, which can differ from the signed key's arrival.
        proof.open();
        this.pause();
        return;
      }
      case 'tap-turn':
        return proof.select(d.turn, proof.beat);
      case 'tap-prev':
      case 'tap-next':
        return proof.select(proof.turn, proof.beat + (d.do === 'tap-prev' ? -1 : 1));
      case 'close':
        return proof.dialog.close();
      case 'hear-tap': {
        proof.dialog.close();
        this.offset = (proof.beat - 1) * 0.5;
        await this.switch(proof.turn);
        // A tap opened from the ledger can be several screens below the
        // transport. Bring the signed key and its price back into view.
        const player = $('.copy-player');
        const box = player.getBoundingClientRect();
        if (box.top < 0 || box.bottom > innerHeight) {
          if (scrollY + box.bottom <= innerHeight) window.scrollTo({ top: 0, behavior: 'instant' });
          else
            player.scrollIntoView({
              block: box.height > innerHeight ? 'end' : 'start',
              behavior: 'instant',
            });
        }
        $('.copy-toggle').focus({ preventScroll: true });
        return this.play();
      }
      case 'try-note': {
        if (this.jam.active) return;
        if (!deck.volume) report('Sound is off. Unmute the record to hear the notes.', false);
        else deck.note(this.r, this.index, Number(d.lane));
        el.classList.add('played');
        clearTimeout(el.releaseKey);
        el.releaseKey = setTimeout(() => el.classList.remove('played'), 150);
        return;
      }
      case 'see-proof': {
        const details = $('#evidence');
        details.open = true;
        details.querySelector('summary').focus({ preventScroll: true });
        details.scrollIntoView({ block: 'start' });
        return;
      }
      case 'quiet':
        setMute();
        return;
      case 'toggle':
        return this.toggle();
      case 'play-sale':
        return this.replaySale();
      case 'challenge':
        return this.challenge();
      case 'race-friend':
        if (this.rival) return this.challenge(this.rival);
        break;
      case 'one-beat':
        if (!this.lesson) return;
        if (this.comparison.button) return this.comparison.stop();
        this.pause();
        return this.comparison.play(el, this.lesson.record, this.lesson.coaching, this.lesson.score);
      case 'race-audio':
        if (this.side !== 'jam') {
          this.pause();
          this.offset = 0;
          await this.switch('jam');
        }
        return this.toggle();
      case 'share-card':
      case 'record-card': {
        if (d.do === 'share-card' && !this.cardEntry) return;
        this.pause();
        return shareCard(() =>
          recordCard(
            this.checked,
            this.edition,
            this.cover,
            d.do === 'share-card' ? this.cardEntry : null,
          ),
        );
      }
      case 'save-challenge': {
        if (!this.latest?.challenge || !this.latest.summary.points) return;
        el.disabled = true;
        el.setAttribute('aria-busy', 'true');
        try {
          const blob = await printChallenge(
            this.edition,
            this.checked,
            this.cover,
            this.latest.score.lead,
          );
          if (!this.events.signal.aborted) {
            saveBlob(blob, filename(this.r) + '-Challenge.png');
            report('Challenge ready. Send the PNG as a file to keep its notes.', false);
          }
        } finally {
          el.disabled = false;
          el.removeAttribute('aria-busy');
        }
        break;
      }
      case 'copy-invite':
        return report(await copyPractice(el), false);
      case 'loop':
        this.loop = !this.loop;
        this.sequence = false;
        if (this.part) this.start(this.pcm, this.seconds, true);
        this.showControls();
        return;
      case 'side':
        return this.switch(d.side);
      case 'solo':
        return this.audition(d.stem);
      case 'full-mix':
        $('[data-do=toggle]').focus({ preventScroll: true });
        return this.switch(this.side);
      case 'jam':
        this.pause();
        return this.jam.open(this.partner);
      case 'wav':
      case 'mid':
        el.disabled = true;
        el.setAttribute('aria-busy', 'true');
        try {
          await downloadMusic(deck, this.r, this.side, d.do, this.data);
        } finally {
          el.disabled = false;
          el.removeAttribute('aria-busy');
        }
        break;
      case 'receipt': {
        const row = this.checked.verified.get(d.receipt);
        saveBlob(
          new Blob([JSON.stringify(row.receipt)], { type: 'application/json' }),
          filename(this.r) + '-' + d.receipt.slice(0, 12) + '.json',
        );
        break;
      }
    }
  }
}

const input = document.createElement('input');
input.type = 'file';
input.accept = 'image/png,.png';
input.id = 'open-sleeve';
input.hidden = true;
document.body.append(input);
let player,
  credits,
  checking = false;
const artHashes = __COVER_DIGESTS__;

async function loadRecord(data, take = null) {
  const checked = await openEdition(data.edition);
  if (
    typeof data.cover !== 'string' ||
    data.cover.length > 1_500_000 ||
    !/^[a-zA-Z0-9+/]+=*$/.test(data.cover)
  )
    throw Error('The cover is damaged.');
  const r = checked.r;
  const images = [false, true].map(
    (small) => artHashes[artSource(r, data.edition.source.operator, small)],
  );
  if (!images.includes(bytesToHex(sha256(from64(data.cover)))))
    throw Error('The artwork does not match this edition.');
  r.inlineArt = 'data:image/webp;base64,' + data.cover;
  if (Object.hasOwn(data, 'challenge'))
    checked.rival = readChallenge(data.edition, checked, data.challenge);
  player?.dispose();
  document.title = r.title + ' · BTA ' + pad(r.serial) + ' · Beat the Ask';
  player = new Player({ ...data, credits, take, example: isSampleSale(data.edition) }, checked);
  window.scrollTo(0, 0);
}
async function fromFile(file, recording = null) {
  if (document.querySelector('.album-sheet[open]')) return;
  if (
    document.querySelector('.share-sheet[open]') ||
    (!file && !recording) ||
    checking ||
    player?.jam.active ||
    player?.replay?.proof?.dialog.open
  )
    return;
  checking = true;
  copy.setAttribute('aria-busy', 'true');
  copy.classList.add('checking-copy');
  try {
    await loadRecord(recording ?? (await openMusicFile(file)));
    report('Opened ' + player.r.title + ' on this device.', false);
    copy.focus({ preventScroll: true });
  } catch (e) {
    report(e.message || 'Check the original file and try again.');
  } finally {
    checking = false;
    copy.removeAttribute('aria-busy');
    copy.classList.remove('checking-copy');
  }
}
function blank() {
  copy.innerHTML = `<div class="open-empty" style="${skin(1)}">
    <div class="brand">${wordmark}</div>
    <div class="open-empty-content">
      ${icon('record', 72)}
      <h1>Play a record file</h1>
      <p>Drop an original Beat the Ask PNG here. The music and signed receipts are read on this device.</p>
      <button type="button" class="btn primary" data-open-png>${icon('folder', 20)} Choose a file</button>
      <small>Screenshots and compressed copies can lose the playable notes.</small>
    </div>
  </div>`;
}
async function boot() {
  const payload = $('#pressing');
  if (!payload) {
    credits = JSON.parse($('#licenses').textContent);
    blank();
    if (parent !== window) {
      window.addEventListener('message', (ev) => {
        if (ev.origin !== location.origin || ev.source !== parent) return;
        if (ev.data?.type === 'record-file' && ev.data.file instanceof File) fromFile(ev.data.file);
        if (ev.data?.type === 'sale-copy' && ev.data.recording) {
          const { edition, cover } = ev.data.recording;
          fromFile(null, { edition, cover });
        }
      });
      parent.postMessage({ type: 'player-ready' }, location.origin);
    }
    return;
  }
  try {
    const data = JSON.parse(payload.textContent);
    credits = data.credits;
    // Only the pinned local takes share a copy. The query chooses
    // an edition and never supplies notes, prices or proof fields.
    let take = null;
    if (data.firstTake) {
      const choice = new URLSearchParams(location.search).get('take');
      take = choice === 'resale' && data.resale ? 'custody' : choice === 'first' ? 'first' : 'second';
      if (take === 'first') data.edition = data.firstTake;
      if (take === 'custody') data.edition = data.resale;
      const { links, source } = data.edition;
      if (
        source.operator !== samples[take].operator ||
        links.lead !== samples[take].sale ||
        links.latest !== (samples[take].resale ?? links.lead)
      )
        throw Error('Unexpected comparison recording.');
    }
    // The devnet handout carries only the additional direct buy. Keep
    // the duet's signed pass and lead when opening the second sale.
    if (
      isDevnetSale(data.edition) &&
      data.resale &&
      new URLSearchParams(location.search).get('take') === 'resale'
    ) {
      const e = data.edition;
      data.edition = {
        ...e,
        links: { ...e.links, latest: data.resale.signature },
        receipts: [...e.receipts, data.resale],
      };
    }
    await loadRecord(data, take);
    // A link into an exported challenge still verifies the complete recording
    // before opening the ready screen. Starting the song needs a user gesture.
    if (location.hash === '#challenge') player.challenge();
    if (location.hash === '#full' && player.hasAlbum) player.playLong(false, false);
    if (location.hash === '#proof' || location.hash === '#slowest') {
      copy.querySelector('[data-do=see-proof]').click();
      if (location.hash === '#slowest') {
        // The signed devnet player alone renders this button. Never take
        // a beat, price or transaction identifier from the URL.
        const slowest = copy.querySelector('.audit-slowest');
        slowest?.focus();
        slowest?.click();
      }
    }
    if (location.hash === '#prices') {
      const origin = copy.querySelector('.price-notes');
      origin.open = true;
      player.playhead.focus({ preventScroll: true });
      copy.querySelector('.copy-score').scrollIntoView({ block: 'start' });
    }
  } catch (e) {
    copy.innerHTML = `<div class="boot blocked"><strong>Can’t open this record</strong>
      <p>The signatures or recording could not be checked. Try a fresh copy from the store.</p></div>`;
    console.warn('Record check', e);
  }
}
input.addEventListener('change', () => {
  const file = input.files?.[0];
  input.value = '';
  fromFile(file);
});
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    !e.defaultPrevented &&
    !player?.jam.active &&
    !player?.replay?.proof?.dialog.open &&
    parent !== window
  ) {
    e.preventDefault();
    parent.postMessage({ type: 'player-leave' }, location.origin);
  }
});
copy.addEventListener('click', (e) => {
  if (e.target.closest('[data-open-png]') && !checking) input.click();
});
for (const type of ['dragover', 'drop'])
  window.addEventListener(type, (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    if (type === 'drop') fromFile(e.dataTransfer.files?.[0]);
  });
boot();
