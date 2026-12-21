// A downloaded record can be played as an instrument. This has no signing
// path, ledger, inventory or score submission. The listener can save a take.
import { Board } from './board.js';
import { toggleScreen, releaseScreen, exitOnEscape } from './fullscreen.js';
import { Take, rehearsal } from './take.js';
import { PadInput } from './pad-input.js';
import { soundData } from '../audio/score.js';

import { icon } from './ui.js';

export class Jam {
  constructor({
    stage,
    copy,
    deck,
    record,
    operator,
    onFinish,
    report,
    setMute,
    signal,
    firstPart = false,
  }) {
    Object.assign(this, { stage, copy, deck, record, operator, onFinish, report, setMute });
    this.firstPart = firstPart;
    this.input = new PadInput(
      stage,
      () => this.active,
      (lane, stamp) => this.hit(lane, stamp),
      signal,
    );
    stage.setAttribute('role', 'main');
    stage.setAttribute('aria-labelledby', 'track-title');
    stage.addEventListener(
      'click',
      (e) => {
        const cmd = e.target.closest('[data-do]')?.dataset.do;
        if (cmd === 'leave') this.close();
        if (cmd === 'fullscreen') toggleScreen().catch((e) => report(e.message));
        if (cmd === 'sound') {
          const muted = setMute();
          const b = stage.querySelector('[data-do=sound]');
          b.innerHTML = icon(muted ? 'muted' : 'volume', 22);
          b.title = muted ? 'Turn sound on' : 'Mute sound';
          b.setAttribute('aria-label', b.title);
        }
        if (cmd === 'begin' || cmd === 'practice')
          this.begin(cmd === 'practice').catch((e) => {
            this.close();
            report(e.message);
          });
      },
      { signal },
    );
    document.addEventListener(
      'keydown',
      (e) => {
        if (!this.active || e.repeat) return;
        if (e.key === 'Escape') {
          if (exitOnEscape(e)) return;
          e.preventDefault();
          this.close();
        } else if (e.code === 'Space' && (e.target === stage || e.target === document.body)) {
          e.preventDefault();
          this.begin().catch((e) => {
            this.close();
            report(e.message);
          });
        }
      },
      { signal },
    );
  }
  get elapsed() {
    return performance.now() - this.take.start;
  }
  open(partner, challenge = null, arcade = null) {
    if (this.active) return;
    this.active = true;
    this.input.clear();
    this.scroll = window.scrollY;
    this.partner = partner;
    this.challenge = challenge;
    this.arcade = arcade;
    this.focus = document.activeElement;
    // A file-open confirmation must not cover the pads after a quick handoff.
    document.querySelector('#toast')?.setAttribute('hidden', '');
    this.copy.hidden = true;
    this.stage.hidden = false;
    this.base = challenge?.base ?? (arcade ? this.record : { ...this.record, ask: 0, minimum: 0 });
    this.ready();
    this.score = { ...soundData(this.record, 'a'), backing: partner?.notes ?? null };
    this.deck.cache.get(this.score).catch(() => {});
    try {
      this.deck.ensure();
    } catch {}
    this.animate();
  }
  mount(practice = false) {
    this.board?.close();
    const room = {
      offline: true,
      state: { operator: this.operator },
      challenge: practice ? null : this.challenge,
    };
    this.board = new Board(
      this.stage,
      room,
      this.deck.prefs,
      practice ? { ...this.base, ask: 0, minimum: 0 } : this.base,
    );
    this.board.onStreak = (index, count) => this.deck.streak(this.record, index, count);
    return this.board;
  }
  ready(report = {}) {
    const { challenge, partner } = this;
    const board = this.mount();
    const ready = board.preview;
    if (this.arcade) {
      board.ready({ ...report, ...this.arcade });
      return;
    }
    board.ready({
      ...report,
      hint: challenge
        ? 'Offline challenge. No credits or token will move.'
        : 'Practice copy. Your original stays intact.',
    });
    ready.querySelector('h2').textContent = challenge?.label ?? 'Play along';
    if (report.practice) return;
    ready.querySelector('p').innerHTML =
      '<b>Tap each shape at the white line.</b> ' +
      (challenge
        ? challenge.rival
          ? 'Race an unsigned practice take from the same price.'
          : 'Race the buyer from the same starting price.'
        : partner
          ? 'Add your part to a duet.'
          : 'Play your own Side B.');
  }
  async begin(practice = false) {
    const { deck } = this;
    if (!this.board || this.board.phase !== 'ready') return;
    const board = practice ? this.mount(true) : this.board;
    board.waiting('Tuning up…');
    let pcm;
    try {
      deck.ensure();
      pcm = await deck.cache.get(practice ? soundData(this.record, 'a') : this.score);
    } catch {
      this.report('Audio unavailable. Follow the shapes to play.');
    }
    if (!this.active || board !== this.board) return;
    this.take = new Take(rehearsal(board.record, performance.now(), 'my-jam'), { practice });
    this.nextDriftCheck = 0;
    board.begin(this.take, this.partner);
    if (pcm) {
      this.origin = deck.at(-this.elapsed);
      for (let i = 4; i > 0; i--)
        deck.cue(
          'count',
          i === 4 ? 84 : i === 1 ? 81 : 76,
          this.origin - i * 0.5,
          i === 4 ? 0.33 : 0.28,
        );
      this.part = deck.part(pcm, { at: this.origin });
    }
  }
  hit(lane, stamp) {
    this.board?.budget?.input(stamp, performance.now());
    const { take, board, deck } = this;
    if (!board || board.phase === 'loading') return;
    board.hitKey(lane);
    if (!take) {
      if (deck.context) deck.note(this.base, 0, lane);
      return;
    }
    const elapsed = this.elapsed,
      index = take.acceptsIndex(elapsed);
    if (index < 0 || elapsed >= take.duration) return;
    for (const hit of take.localStrike(index, lane, elapsed)) {
      board.grade(index, hit.grade, hit.delta);
      board.score();
      deck.cue(
        !hit.grade ? 'miss' : hit.grade === 2 ? 'tick' : 'soft',
        hit.grade === 2 ? 86 : 77,
        deck.clock,
        hit.grade ? 0.15 : 0.11,
      );
      if (this.part && hit.grade)
        deck.reply(this.record, index, hit.code, this.origin, this.firstPart);
    }
  }
  animate = () => {
    const { board, take } = this;
    if (!this.active) return;
    if (take) {
      const elapsed = this.elapsed;
      const missed = take.misses(elapsed);
      if (missed.length) {
        board.grade(missed.at(-1), 0, null);
        board.score();
      }
      if (
        this.part &&
        this.deck.context?.state === 'running' &&
        elapsed > 0 &&
        elapsed >= (this.nextDriftCheck ?? 0)
      ) {
        board.budget.drift.push(Math.abs((this.deck.outputNow() - this.origin) * 1000 - elapsed));
        this.nextDriftCheck = elapsed + 500;
      }
      board.draw(elapsed);
      if (elapsed >= take.duration) {
        if (take.practice) {
          this.part?.stop();
          this.part = null;
          this.take = null;
          this.input.clear();
          this.deck.stopCues();
          this.ready(take.practiceReport());
          this.frame = requestAnimationFrame(this.animate);
          return;
        }
        const summary = take.status(),
          score = { ...this.score, lead: take.run.notes };
        this.close();
        this.onFinish({ summary, score, challenge: this.challenge, partner: this.partner });
        return;
      }
    } else board.idle();
    this.frame = requestAnimationFrame(this.animate);
  };
  close() {
    if (!this.active) return;
    releaseScreen();
    this.active = false;
    this.input.clear();
    cancelAnimationFrame(this.frame);
    this.part?.stop();
    this.part = null;
    this.deck.stopCues();
    this.board?.close();
    this.board = null;
    this.take = null;
    this.stage.hidden = true;
    this.stage.replaceChildren();
    this.copy.hidden = false;
    window.scrollTo({ top: this.scroll, behavior: 'instant' });
    if (this.focus?.isConnected) this.focus.focus({ preventScroll: true });
  }
}
