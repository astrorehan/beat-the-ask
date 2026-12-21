import { BeatComparison, reviewRound } from './coach.js';
import { BEAT, HOLD, pointsOf, encodeStrike } from '../shared/rules.js';
import { turnTimings } from '../shared/metrics.js';
import { soundData } from '../audio/score.js';
import { mixStart, takeLabel, takeMix } from './duet.js';
import { position } from '../audio/playback.js';
import { followGroove } from './arm.js';
import { icon, isActive, ownerOf, balanceOf } from './ui.js';
import { Take, rehearsal, hasAttempt, receiptPrice } from './take.js';
import { PadInput } from './pad-input.js';
import { Board } from './board.js';
import { releaseScreen, exitOnEscape } from './fullscreen.js';
import { timeLeft } from './pieces.js';
import { offerView, watchView, handoffView } from './offer.js';

const ownable = (room, r) => !!r && !r.external && (ownerOf(r) === room.actor ? !r.ask : r.ask > 0);
const running = new Set(['practice', 'watch', 'live', 'confirming']);
function performanceScore(record, actor, practice = false) {
  const side = soundData(record, 'a');
  if (!practice) {
    const other = partnerFor(record, actor);
    if (other) side.backing = other.notes;
  }
  return side;
}
const partnerFor = (record, actor) =>
  [record.assist, record.lead, record.backing].find((t) => t?.points && t.player !== actor);

export class Game {
  constructor({ room, sheet, shop, deck, listener, prefs, stage, store, rerender, fail, select }) {
    Object.assign(this, {
      room,
      sheet,
      shop,
      deck,
      listener,
      prefs,
      stage,
      store,
      rerender,
      fail,
      select,
    });
    this.comparison = new BeatComparison(deck);
    this.phase = 'off';
    this.token = 0;
    this.frame = 0;
    this.observing = false;
    this.replies = new Set();
    this.activeRequests = new Set();
    this.exitCtrl = null;

    stage.tabIndex = -1;
    stage.setAttribute('role', 'main');
    stage.setAttribute('aria-labelledby', 'track-title');
    this.input = new PadInput(
      stage,
      () => this.active && !this.sheet.open && !this.observing,
      (lane, stamp) => this.punch(lane, stamp),
    );
    document.addEventListener('keydown', (e) => this.keydown(e));
    room.addEventListener('tap', (e) => this.accept(e.detail));
    room.addEventListener('state', () => this.observe());
    room.addEventListener('network', () => this.connection());
    this.tick = this.tick.bind(this);
  }
  get active() {
    return this.phase !== 'off';
  }
  get now() {
    return this.room.now();
  }
  get current() {
    return this.room.record(this.serial);
  }
  get record() {
    return this.take?.record ?? this.pick;
  }
  get elapsed() {
    return this.now - this.take.start;
  }
  get isOver() {
    return this.take && this.now >= this.take.run.until;
  }
  $(query) {
    return this.stage.querySelector(query);
  }
  ownsRun(record) {
    return !!record && record.run.player === this.room.actor && isActive(record, this.now);
  }
  stillPlaying(rec) {
    return (
      this.take &&
      rec?.serial === this.serial &&
      rec.revision === this.take.record.revision &&
      rec.run.player === this.take.run.player &&
      rec.run.startsAt === this.take.start
    );
  }
  soundOn() {
    try {
      this.deck.ensure();
      return true;
    } catch {
      if (!this.prefs.silent) this.sheet.message('Audio is unavailable. Follow the shapes to play.');
      return false;
    }
  }
  open(serial, kind = 'start') {
    const { room, sheet, listener } = this;
    sheet.toast.hidden = true;
    let r = room.record(serial);
    if (!r) throw Error('No record was selected.');
    const watch = kind === 'watch' && !this.ownsRun(r);
    const busy = room.state.records.find((item) => this.ownsRun(item));
    if (busy && !watch && busy.serial !== serial) {
      r = busy;
      sheet.close(true);
      sheet.message('Returning to your active session on ' + r.title + '.');
    }
    const resume = this.ownsRun(r);
    if (watch && !isActive(r, this.now)) throw Error('That session is over.');
    if (!resume && !watch && (!ownable(room, r) || isActive(r, this.now)))
      throw Error('That record is no longer available. Pick another to play.');
    this.token++;
    this.serial = r.serial;
    this.previousFocus = document.activeElement;
    this.scroll = window.scrollY;
    sheet.close(true);
    listener.close();
    // Deep links open only the ready card. Wait for a user gesture for audio.
    if (kind !== 'preview') this.soundOn();
    this.phase = 'opening';
    this.stage.hidden = false;
    this.store.hidden = true;
    this.stage.scrollTop = 0;
    this.pick = r;
    this.take = null;
    this.observing = watch;
    this.held = false;
    if (resume || watch) {
      this.mount(watch ? 'watch' : 'live');
      this.enter(r, { watch });
    } else this.ready();
  }
  mount(mode = 'ready') {
    this.board?.close();
    this.stage.style.removeProperty('--saved');
    this.board = new Board(this.stage, this.room, this.prefs, this.pick, mode);
    this.board.onStreak = (index, count) => this.deck.streak(this.pick, index, count);
    this.stage.scrollTop = 0;
  }
  warm(record) {
    if (!this.deck.volume) return;
    this.deck.cache.get(performanceScore(record, this.room.actor)).catch(() => {});
  }
  ready(options = {}) {
    const r = this.current;
    if (!r || !ownable(this.room, r) || isActive(r, this.now)) {
      this.reset();
      this.sheet.message('The listing changed. Check its current status.');
      return;
    }
    this.stopMusic();
    this.token++;
    this.pick = r;
    this.take = null;
    this.observing = false;
    this.phase = 'ready';
    this.mount();
    this.board.ready(options);
    this.warm(r);
    this.loop();
  }
  // A short rehearsal never requests a seat in the credit ledger. No
  // registration, signature, reservation or account mutation is needed.
  async begin(practice = false) {
    if (this.phase !== 'ready') return;
    this.phase = 'loading';
    const { room, board, deck, pick } = this;
    this.soundOn();
    const token = ++this.token;
    const ready = async () => {
      if (!deck.context || !deck.volume) return null;
      try {
        return await deck.cache.get(performanceScore(pick, room.actor, practice));
      } catch {
        return null;
      }
    };
    try {
      const known = room.record(pick.serial);
      if (!practice && (known?.revision !== pick.revision || !ownable(room, known)))
        throw Error('The listing changed. Check the latest price.');
      board.waiting('Preparing the record…');
      if (practice) {
        const pcm = await ready();
        if (token !== this.token) return;
        this.enter(rehearsal(pick, this.now, room.actor), { practice, pcm });
        return;
      }
      const [pcm] = await Promise.all([ready(), room.enroll(), room.sync()]);
      if (token !== this.token) return;
      if (document.hidden || !room.linked)
        throw Error('Keep this tab active and connected before starting.');
      const active = room.state.records.find((r) => this.ownsRun(r));
      if (active) throw Error('Another tab already has an active session.');
      board.waiting('Reserving your turn…');
      const { record } = await room.act('start', { revision: pick.revision }, pick.serial);
      if (token !== this.token) {
        if (this.ownsRun(record)) await this.cancelRecord(record).catch(() => {});
        return;
      }
      this.enter(record, { pcm });
    } catch (e) {
      if (token !== this.token) return;
      const r = this.current;
      if (this.ownsRun(r)) {
        this.enter(r, {});
        return;
      }
      if (r && r.revision === pick.revision && ownable(room, r)) this.ready();
      else this.reset();
      this.fail(e);
    }
  }

  enter(record, { watch = false, practice = false, pcm = null }) {
    const take = (this.take = new Take(record, { practice, watch }));
    this.pick = record;
    this.replies.clear();
    this.activeRequests.clear();
    this.observing = watch;
    this.phase = practice ? 'practice' : watch ? 'watch' : 'live';
    this.board.begin(take, partnerFor(record, take.run.player));
    take.merge(record.run);
    take.misses(this.elapsed);
    this.board.score();
    this.connection();
    if (this.elapsed >= take.duration) {
      this.completeSong();
      return;
    }
    this.startMusic(pcm);
    this.loop();
  }
  loop() {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(this.tick);
  }
  stopMusic() {
    this.playing?.stop();
    this.playing = null;
    this.startAt = null;
    this.deck.stopCues();
  }

  async startMusic(prepared = null) {
    const { take, deck } = this;
    if (!deck.context || !deck.volume || !take || !running.has(this.phase)) return;
    const stamp = (this.audioRequest = (this.audioRequest ?? 0) + 1);
    try {
      const pcm =
        prepared ??
        (await deck.cache.get(performanceScore(take.record, take.run.player, take.practice)));
      if (
        stamp !== this.audioRequest ||
        take !== this.take ||
        !running.has(this.phase) ||
        !this.active ||
        this.elapsed >= take.duration
      )
        return;
      this.stopMusic();
      const target = deck.at(-this.elapsed);
      this.startAt = target;
      for (let i = 4; i >= 1; i--) {
        const when = target - i * 0.5;
        if (when > deck.clock)
          deck.cue('count', i === 4 ? 84 : i === 1 ? 81 : 76, when, i === 4 ? 0.33 : 0.28);
      }
      this.playing = deck.part(pcm, { at: target });
      this.nextDriftCheck = this.now + 960;
      this.audioDrift = 0;
    } catch {
      if (take === this.take && this.active)
        this.sheet.message('Playback unavailable. You can still follow the shapes.');
    }
  }
  resync() {
    if (
      !this.playing ||
      !this.take ||
      this.now < this.nextDriftCheck ||
      this.deck.context?.state !== 'running'
    )
      return;
    const drift = Math.abs((this.deck.outputNow() - this.startAt) * 1000 - this.elapsed);
    this.board?.budget?.drift.push(drift);
    this.nextDriftCheck = this.now + 470;
    this.audioDrift = drift > 84 ? this.audioDrift + 1 : 0;
    if (this.audioDrift === 2 && this.elapsed > 0) this.startMusic();
  }
  soundChanged() {
    if (!this.active || !this.deck.volume) return;
    if (!this.soundOn()) return;
    if (this.phase === 'ready') this.warm(this.record);
    if (this.take && running.has(this.phase) && !this.playing) this.startMusic();
  }
  connection() {
    if (!this.take || this.take.practice || !this.board) return;
    if (!this.room.linked) this.board.tip.textContent = 'Reconnecting… Keep playing';
    else
      this.board.tip.textContent = this.take.watch
        ? 'Live guest performance'
        : 'Hit the shapes on the white line';
  }
  observe() {
    if (!this.active || !this.take || this.take.practice) return;
    const r = this.current;
    if (!r || !this.stillPlaying(r)) {
      // Ignore an in-flight response which predates the signed start.
      if (r && r.revision < this.take.record.revision) return;
      if (this.phase === 'settling' || this.phase === 'closing') return;
      if (this.observing) {
        this.handoff(r);
        return;
      }
      if (this.phase !== 'released') {
        this.reset();
        this.sheet.message('The session changed in another tab. The store is up to date.');
      }
      return;
    }
    this.accept({ serial: r.serial, revision: r.revision, run: r.run });
  }
  accept({ serial, revision, run, tx }) {
    const take = this.take;
    if (
      !take ||
      take.practice ||
      serial !== this.serial ||
      revision !== take.record.revision ||
      !running.has(this.phase)
    )
      return;
    this.reflect(take.merge(run, tx));
  }
  reflect(updates) {
    const { take, board } = this;
    if (!updates.length || !take || !board) return;
    for (const { index, code, grade, delta } of updates) {
      const late = this.elapsed - index * BEAT;
      if (late > 450) continue;
      board.grade(index, grade, delta);
      if (!grade || this.startAt == null || this.replies.has(index)) continue;
      this.replies.add(index);
      this.deck.reply(take.record, index, code, this.startAt);
    }
    board.score();
  }
  keydown(e) {
    if (!this.active || this.sheet.open || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'Escape') {
      if (exitOnEscape(e)) return;
      e.preventDefault();
      if (!e.repeat) this.leave().catch(this.fail);
      return;
    }
    if (
      this.phase === 'ready' &&
      e.code === 'Space' &&
      (e.target === this.stage || e.target === document.body)
    ) {
      e.preventDefault();
      if (!e.repeat) this.begin().catch(this.fail);
      return;
    }
  }

  punch(lane, stamp) {
    this.board?.budget?.input(stamp, performance.now());
    const { take, board, room, deck } = this;
    if (!board || !['ready', 'live', 'practice'].includes(this.phase) || this.observing) return;
    board.hitKey(lane);
    if (this.phase === 'ready') {
      if (this.soundOn()) deck.note(this.record, 0, lane);
      return;
    }
    const elapsed = this.elapsed,
      index = take.acceptsIndex(elapsed);
    if (index < 0 || elapsed >= take.duration) return;
    const correct = take.record.lanes[index] === lane;
    const expected = encodeStrike(Math.round(elapsed - index * BEAT), correct);
    const projected = pointsOf(expected);
    if (take.practice) {
      this.reflect(take.localStrike(index, lane, elapsed));
    } else {
      // The signed request goes first. The highlighted pad is immediate,
      // while combo, grade and price only use accepted account data.
      take.pending.add(index);
      const result = room.strike(take.record, index, lane);
      board.confirmation();
      take.remember(index, lane, elapsed);
      this.activeRequests.add(result);
      result
        .then((answer) => this.accept(answer))
        .catch((e) => {
          if (this.take !== take || hasAttempt(take.run, index)) return;
          take.pending.delete(index);
          take.failed.add(index);
          this.board?.confirmation();
          if (['Timing', 'Clock'].includes(e.code) && this.board && room.linked) {
            const board = this.board;
            const hint =
              e.code === 'Clock'
                ? 'Validator clock outside window · Keep playing'
                : `Beat ${index + 1} outside timing window · Keep playing`;
            board.tip.textContent = hint;
            board.later(() => {
              if (this.take === take && board.tip.textContent === hint) this.connection();
            }, 1900);
          } else if (!['Timing', 'Attempt', 'Expired'].includes(e.code)) {
            room.refresh().catch(() => {});
            if (this.board && this.take === take)
              this.board.tip.textContent = 'Input unconfirmed · Rechecking';
          }
        })
        .finally(() => this.activeRequests.delete(result));
    }
    if (deck.context && deck.volume) {
      deck.cue(
        !projected ? 'miss' : projected === 2 ? 'tick' : 'soft',
        projected === 2 ? 86 : 77,
        deck.clock,
        projected ? 0.15 : 0.11,
      );
    }
  }
  tick() {
    const { take, board, phase } = this;
    this.frame = 0;
    if (!this.active) return;
    if (phase === 'ready' || phase === 'loading') {
      board.idle();
    } else if (phase === 'offer' || phase === 'watch-offer') {
      this.updateOffer();
    } else if (take && running.has(phase)) {
      const elapsed = this.elapsed;
      if (this.isOver && take.pending.size === 0 && !take.practice) {
        this.expire();
        return;
      }
      const misses = take.misses(elapsed);
      if (misses.length) {
        board.score();
        if (elapsed - misses.at(-1) * BEAT < 510) board.grade(misses.at(-1), 0, null, null);
      }
      board.draw(elapsed);
      this.resync();
      if (elapsed >= take.duration && phase !== 'confirming') {
        this.completeSong().catch(this.fail);
        return;
      }
    } else return;
    if (this.active && !this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  async completeSong() {
    const { take, room } = this;
    if (!take) return;
    this.phase = 'confirming';
    this.stopMusic();
    if (take.practice) {
      this.ready(take.practiceReport());
      return;
    }
    if (this.activeRequests.size) {
      this.board.tip.textContent = 'Confirming the final beat…';
      await Promise.allSettled([...this.activeRequests]);
    }
    if (this.take !== take || this.phase !== 'confirming') return;
    if (take.failed.size || !room.linked) {
      await room.refresh().catch(() => {});
      if (this.take !== take || this.phase !== 'confirming') return;
    }
    if (this.isOver) {
      this.expire();
      return;
    }
    this.offer();
  }

  clearAudition() {
    this.comparison.stop();
    this.previewToken = (this.previewToken ?? 0) + 1;
    this.previewPart?.stop();
    this.previewPart = null;
    this.previewSide = null;
    this.lastPreviewBeat = -1;
    this.$('.take-plot .current')?.classList.remove('current');
  }
  showAudition() {
    if (!this.previewPart) return;
    const seconds = position(this.previewPart, this.deck.outputNow());
    const i = Math.max(0, Math.min(31, Math.floor(seconds * 2)));
    if (i === this.lastPreviewBeat) return;
    const current = this.$('.take-plot .current');
    current?.classList.remove('current');
    this.$(`.take-plot i:nth-child(${i + 1})`)?.classList.add('current');
    this.lastPreviewBeat = i;
    followGroove(this.$('.track-art .pickup'), (i + 1) / 32);
  }
  previewLabels(loading = null) {
    const offerPass = !!this.$('[data-mix=pass]');
    for (const button of this.stage.querySelectorAll('[data-do=audition]')) {
      const side = button.dataset.mix;
      const active = this.previewSide === side;
      const pending = loading === side;
      button.setAttribute('aria-pressed', String(active));
      const name = takeLabel(this.record, side, offerPass);
      const symbol = pending ? '<span class="loader"></span>' : icon(active ? 'pause' : 'play', 18);
      button.innerHTML = symbol + ' ' + name;
      const role = offerPass && side !== 'a' ? (side === 'pass' ? ' if passed' : ' if bought') : '';
      button.setAttribute('aria-label', (active ? 'Pause ' : 'Listen to ') + name + role);
    }
    this.$('.track-art')?.classList.toggle('is-playing', !!this.previewPart);
    const cue = this.$('[data-hearing]');
    if (cue) {
      cue.hidden = !this.previewPart;
      cue.innerHTML =
        icon('meter', 17) +
        (this.previewSide === 'pass'
          ? 'If passed'
          : offerPass && this.previewSide === 'run'
            ? 'If bought'
            : this.previewSide === 'buyer'
              ? 'Without helper'
              : this.previewSide === 'run'
                ? this.observing
                  ? 'Guest take'
                  : 'Your take'
                : 'Original');
      if (!this.previewPart) this.$('.take-plot .current')?.classList.remove('current');
    }
    const label = this.$('[data-disc-side]');
    if (label) label.textContent = this.previewSide && this.previewSide !== 'a' ? 'B' : 'A';
  }
  async audition(side) {
    this.comparison.stop();
    if (!['offer', 'watch-offer'].includes(this.phase) || this.isOver) return;
    if (!this.soundOn()) return;
    if (this.previewSide === side && this.previewPart) {
      this.previewOffset = position(this.previewPart, this.deck.outputNow());
      this.clearAudition();
      this.previewLabels();
      return;
    }
    if (!this.deck.volume) {
      this.sheet.message('Preview muted. Turn sound on to listen.');
      return;
    }
    const ticket = (this.previewToken = (this.previewToken ?? 0) + 1);
    this.previewLabels(side);
    try {
      const pcm = await this.deck.cache.get(takeMix(this.record, side));
      if (ticket !== this.previewToken) return;
      const timing = mixStart(this.previewPart, this.deck.clock, this.previewOffset);
      this.previewPart?.stop(0.033);
      this.previewSide = side;
      this.previewPart = this.deck.part(pcm, {
        ...timing,
        fade: 0.02,
        onend: () => {
          this.previewSide = null;
          this.previewPart = null;
          this.lastPreviewBeat = -1;
          this.previewOffset = 0;
          this.previewLabels();
        },
      });
    } finally {
      if (ticket === this.previewToken) this.previewLabels();
    }
  }
  offer() {
    const r = this.record;
    this.phase = this.observing ? 'watch-offer' : 'offer';
    this.board?.close();
    this.board = null;
    this.stopMusic();
    this.clearAudition();
    this.previewOffset = 0;
    const render = this.observing ? watchView : offerView;
    this.coaching = this.observing
      ? null
      : reviewRound(r, {
          mode: 'shop',
          actor: this.room.actor,
          operator: this.room.state.operator,
        });
    const timing = turnTimings(
      this.room.state.cluster,
      this.take.tapTransactions,
      this.take.status().signed,
    );
    this.stage.innerHTML = render(this.room, r, this.prefs, this.coaching, timing);
    this.stage.scrollTop = 0;
    this.stage.focus({ preventScroll: true });
    if (r.run.points && !this.observing) this.deck.chime();
    if (this.deck.context && this.deck.volume) {
      const side = r.run.points ? 'run' : 'a';
      this.deck.cache.get(soundData(r, side)).catch(() => {});
    }
    this.previewLabels();
    this.updateOffer();
    this.loop();
  }
  updateOffer() {
    if (!this.take) return;
    this.showAudition();
    const { until } = this.take.run;
    const remaining = Math.max(0, until - this.now);
    if (remaining <= 0) {
      this.expire();
      return;
    }
    const label = this.$('[data-deadline]');
    if (!label) return;
    const next = timeLeft(until, this.now);
    if (next !== label.textContent) label.textContent = next;
    const fill = this.$('[data-deadline-bar]');
    fill.style.transform = `scaleX(${Math.min(1, remaining / HOLD).toFixed(4)})`;
    fill.parentElement.parentElement.classList.toggle('urgent', remaining < 8000);
  }
  handoff(record, options = {}) {
    if (!record) {
      this.reset();
      return;
    }
    const earlier = this.record;
    const passed = record.assist.points > earlier.assist.points;
    const purchased = record.trades > earlier.trades;
    this.token++;
    this.phase = 'released';
    this.pick = record;
    this.take = null;
    this.clearAudition();
    this.stopMusic();
    this.board?.close();
    this.board = null;
    cancelAnimationFrame(this.frame);
    this.stage.innerHTML = handoffView(this.room, record, this.prefs, {
      passed,
      purchased,
      ...options,
    });
    this.stage.scrollTop = 0;
    this.stage.focus({ preventScroll: true });
  }
  expire() {
    this.handoff(this.current ?? this.record, { home: !this.observing });
  }
  quitControls(locked) {
    for (const el of this.stage.querySelectorAll('button')) el.disabled = locked;
  }
  async cancelRecord(record) {
    if (!this.ownsRun(record)) return;
    return this.room.act('finish', { revision: record.revision, mode: 0 }, record.serial);
  }
  async releaseFromStore(serial) {
    if (this.active) return;
    const record = this.room.record(serial);
    if (!this.ownsRun(record)) return;
    await this.sheet.write(null, async () => {
      await this.cancelRecord(record);
      this.sheet.message('Record released. No credits spent.');
    });
  }
  async leave() {
    if (!this.active || ['settling', 'closing'].includes(this.phase)) return;
    const take = this.take;
    const shouldRelease = take && !take.practice && !take.watch && this.ownsRun(take.record);
    this.phase = 'closing';
    this.token++;
    this.quitControls(true);
    this.stopMusic();
    this.clearAudition();
    if (shouldRelease) {
      try {
        await this.cancelRecord(take.record);
      } catch (e) {
        await this.room.refresh().catch(() => {});
        if (this.ownsRun(this.current)) {
          this.sheet.message('Release not confirmed. You can resume or wait for expiry.', true);
        }
      }
    }
    this.reset();
  }
  reset() {
    this.phase = 'off';
    releaseScreen();
    this.token++;
    this.input.clear();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.clearAudition();
    this.stopMusic();
    this.board?.close();
    this.board = null;
    this.take = null;
    this.pick = null;
    this.stage.hidden = true;
    this.stage.replaceChildren();
    this.store.hidden = false;
    this.rerender();
    window.scrollTo({ top: this.scroll || 0, behavior: 'instant' });
    const restore = this.previousFocus;
    if (restore?.isConnected && restore !== document.body) restore.focus({ preventScroll: true });
    else document.querySelector('#main')?.focus({ preventScroll: true });
  }

  async settle(cmd, el) {
    if (this.phase !== 'offer' || !this.take || this.take.watch || this.take.practice) return;
    if (this.isOver) {
      this.expire();
      return;
    }
    const { room, record: r } = this;
    const revision = Number(el.dataset.revision);
    if (!this.stillPlaying(this.current) || r.revision !== revision)
      throw Error('The offer changed in another tab.');
    const buy = cmd === 'buy-take';
    const mode = cmd === 'keep-take' ? 2 : cmd === 'pass-take' ? 1 : 0;
    const expected = Number(el.dataset.expected);
    if (buy && receiptPrice(r).total !== expected) throw Error('Check the latest confirmed price.');
    if (buy && balanceOf(room) < expected)
      throw Error('Your wallet no longer has enough test credits.');
    this.phase = 'settling';
    this.clearAudition();
    this.previewLabels();
    this.quitControls(true);
    el.setAttribute('aria-busy', 'true');
    const token = ++this.token;
    try {
      const outcome = buy
        ? await room.act('buy', { expected, revision, played: true }, r.serial)
        : await room.act('finish', { revision, mode }, r.serial);
      if (token !== this.token) return;
      if (!buy && !mode) {
        this.ready();
        return;
      }
      this.reset();
      this.deck.chime(72);
      this.shop.success(
        outcome.record,
        outcome.receipt,
        buy ? 'buy' : mode === 1 ? 'assist' : 'overdub',
        outcome.recovered,
      );
    } catch (e) {
      if (token !== this.token) return;
      await room.refresh().catch(() => {});
      if (this.stillPlaying(this.current) && !this.isOver) {
        this.phase = 'offer';
        el.removeAttribute('aria-busy');
        this.quitControls(false);
        this.loop();
      } else this.reset();
      throw e;
    }
  }
  async click(cmd, el, serial) {
    switch (cmd) {
      case 'start':
      case 'return':
      case 'watch':
        return this.open(serial, cmd);
      case 'begin':
        return this.begin(false);
      case 'practice':
        return this.begin(true);
      case 'leave':
        return this.leave();
      case 'cancel':
        return this.releaseFromStore(serial);
      case 'new-round':
        return this.ready();
      case 'new-watch': {
        const current = this.serial;
        this.reset();
        return this.open(current, 'watch');
      }
      case 'one-beat':
        if (this.phase !== 'offer' || this.isOver || !this.coaching) return;
        if (this.comparison.button) return this.comparison.stop();
        this.clearAudition();
        this.previewLabels();
        return this.comparison.play(el, this.record, this.coaching);
      case 'audition':
        return this.audition(el.dataset.mix);
      case 'keep-take':
      case 'pass-take':
      case 'buy-take':
      case 'retry-take':
        return this.settle(cmd, el);
    }
  }
}
