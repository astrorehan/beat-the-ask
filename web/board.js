import { FrameBudget, recordTiming } from './performance.js';
import { BEAT, KEYS, credits, pointsOf } from '../shared/rules.js';
import { tapDuration } from '../shared/metrics.js';
import { esc, icon, pad, dollars } from './ui.js';
import { followGroove } from './arm.js';
import { KEYSKIN, shape } from './market.js';
import { pitch, noteName } from '../audio/score.js';

import { Roll } from './roll.js';
import { Harmony } from './harmony.js';
import { receiptPrice, hasAttempt } from './take.js';
import { frameView, stageCredits, expiredCard, readyCard, waitingCard } from './stage-view.js';

const text = (node, value) => {
  const valueText = String(value);
  if (node && node.textContent !== valueText) node.textContent = valueText;
};
const cap = (n, a, b) => Math.min(b, Math.max(a, n));

function roomCue(room, r) {
  if (room.challenge) return 'Racing the replay';
  if (room.offline) return 'Playing along';
  if (!r.ask) return 'Recording Side B';
  if (r.assist?.points) return 'Assisted price';
  return 'Playing Side A';
}

// One consistent transport and keyboard for practice, gameplay and live
// spectators. No state or network requests originate in this view.
export class Board {
  constructor(root, room, prefs, r, mode = 'ready') {
    this.root = root;
    this.room = room;
    this.prefs = prefs;
    this.record = r;
    this.drop = 0;
    this.until = 0;
    this.timers = new Set();
    root.innerHTML = frameView(room, r, prefs, mode);
    this.game = this.$('.game-screen');
    this.keys = [...this.root.querySelectorAll('.pad')];
    this.canvas = this.$('#notes');
    this.roll = new Roll(this.canvas, prefs);
    this.preview = this.$('[data-ready-anchor]');
    this.line = this.$('[data-judgement]');
    this.meter = this.$('.time-fill i');
    this.meterType = this.$('[data-meter-type]');
    this.time = this.$('[data-left]');
    this.counter = this.$('[data-countdown]');
    this.title = this.$('[data-personal]');
    this.amount = this.$('[data-amount]');
    this.cut = this.$('[data-cut]');
    this.breakdown = this.$('[data-offer-details]');
    this.signed = this.$('[data-er]');
    this.compactSigned = this.$('[data-compact-er]');
    this.deckCue = this.$('[data-deck-cue]');
    this.turntable = this.$('.track-art');
    this.arm = this.$('.track-art .pickup');
    this.source = this.$('[data-spot]');
    this.head = this.$('[data-head]');
    this.spots = [...this.root.querySelectorAll('.source-roll circle')];
    this.noteDisplay = this.$('[data-market-key]');
    this.notes = this.record.lanes.map((lane, i) => {
      const name = noteName(pitch(this.record.asset, i, lane));
      return `<b style="--key:${KEYSKIN[lane]}">${shape(lane, 13)} ${KEYS[lane]}</b>${name}`;
    });
    this.tip = this.$('[data-pad-tip]');
    this.combo = this.$('[data-combo]');
    this.perfect = this.$('[data-perfect]');
    this.good = this.$('[data-good]');
    this.missed = this.$('[data-missed]');
    this.rival = this.$('[data-rival-price]');
    this.playerFace = this.$('.offer-now .guest-face');
    this.rivalFace = this.$('.rival .guest-face');
    this.margin = this.$('[data-margin]');
    this.callout = this.$('[data-callout]');
    this.history = [...this.root.querySelectorAll('.beat-slots i')];
    this.charges = [...this.root.querySelectorAll('.combo-charge i')];
    this.ticket = this.$('.price-ticket');
    this.range = this.$('[data-earned]');
    this.statusHint = this.$('[data-score-hint]');
    this.lastLeft = this.lastPoint = this.lastCount = -1000;
    this.activeKeys = Array(4).fill(0);
    this.roll.redraw = () => this.still();
    this.mode(mode);
    this.focus();
  }
  $ = (selector) => this.root.querySelector(selector);
  later(fn, delay) {
    const timer = setTimeout(() => {
      fn();
      this.timers.delete(timer);
    }, delay);
    this.timers.add(timer);
  }
  focus() {
    this.root.scrollTop = 0;
    this.root.focus({ preventScroll: true });
  }
  mode(state) {
    this.phase = state;
    this.game.dataset.state = state;
    const leave = ['ready', 'released', 'watch'].includes(state) ? 'Back' : 'Leave';
    const button = this.$('.stage-leave');
    text(button.querySelector('span'), leave);
    button.setAttribute('aria-label', leave + ' game');
    button.title = leave + ' · Esc';
  }
  ready(extra = {}) {
    this.mode('ready');
    this.preview.innerHTML = readyCard(this.record, extra);
    this.roll.setDemo(this.preview.firstElementChild);
    this.focus();
    this.tip.textContent = 'Try the keys below or use D, F, J, K';
    this.idle();
  }
  waiting(copy) {
    this.mode('loading');
    this.preview.innerHTML = waitingCard(copy);
    this.roll.setDemo(this.preview.firstElementChild);
    this.tip.textContent = 'Wait for the four-beat count-in';
    this.line.textContent = '';
    this.focus();
  }
  released(watch, reason) {
    this.mode('released');
    this.turntable.classList.remove('is-playing');
    this.callout.textContent = '';
    this.take = null;
    this.counter.hidden = true;
    this.line.textContent = '';
    this.meterType.textContent = 'Finished';
    if (!this.preview) {
      this.preview = document.createElement('div');
      this.preview.setAttribute('data-ready-anchor', '');
      this.canvas.after(this.preview);
    }
    this.preview.innerHTML = expiredCard(this.record, watch, reason);
    this.roll.setDemo(this.preview.firstElementChild);
    this.tip.textContent = '';
    this.keys.forEach((el) => (el.disabled = true));
    this.roll.draw(this.record, 0, null, { ready: true });
    this.focus();
  }
  begin(take, partner = null) {
    this.take = take;
    this.budget = new FrameBudget();
    this.roll.setDemo(null);
    this.mode(take.watch ? 'watch' : take.practice ? 'practice' : 'live');
    if (this.preview) this.preview.replaceChildren();
    this.focus();
    this.tip.textContent = take.watch
      ? 'Live guest performance'
      : take.practice
        ? 'Practice · No credits or reservation'
        : 'Hit the shapes on the white line';
    this.isScore = !this.record.ask || take.practice;
    if (take.practice) {
      text(this.title, 'Practice');
      this.game.dataset.mode = 'score';
      text(this.$('[data-upper]'), '0 pts');
      text(this.$('[data-lower]'), take.count * 2 + ' pts');
      text(this.statusHint, 'Practice · No credits used');
      for (const item of this.history.slice(take.count)) item.hidden = true;
    }
    this.turntable.classList.add('is-playing');
    text(this.deckCue, take.practice ? 'Sound check · 8 notes' : roomCue(this.room, this.record));
    if (!take.practice && partner?.notes?.some(Boolean)) {
      const helper = this.record.ask && this.record.assist?.player === partner.player;
      this.harmony = new Harmony(this, partner.notes, helper ? 'Assist' : 'Duet');
    }
    this.score();
  }
  score() {
    const { take, isScore, room } = this;
    if (!take) return;
    const st = take.status(),
      price = st.quote;
    const showing = isScore ? st.points : price.total;
    const prev = this.displayValue;
    const change = isScore ? showing - prev : prev - showing;
    if (showing !== prev) {
      this.displayValue = showing;
      this.amount.innerHTML = isScore
        ? `${st.points} <span>/ ${take.count * 2}</span>`
        : stageCredits(price.total);
      const savings = isScore
        ? `${st.perfect + st.good} of ${take.count} hits`
        : price.personal
          ? credits(price.personal) + ' cr off'
          : price.saved
            ? credits(price.saved) + ' cr passed on'
            : 'Hit notes to save';
      text(this.breakdown, room.challenge?.label ?? savings);
      const earned = st.points / (take.count * 2);
      this.range.style.transform = `scaleX(${earned.toFixed(5)})`;
      this.range.parentElement.style.setProperty('--earned', earned * 100 + '%');
      this.ticket.classList.toggle('at-goal', earned === 1);
      if (change > 0) this.gain(change);
    }
    this.points = st.points;
    this.streak(st.combo);
    text(this.perfect, st.perfect);
    text(this.good, st.good);
    text(this.missed, st.missed);
    for (let i = 0; i < take.count; i++) {
      const code = take.codes[i];
      if (code === null) continue;
      const value = String(pointsOf(code));
      const dot = this.history[i];
      if (dot.dataset.grade !== value) dot.dataset.grade = value;
    }
    this.confirmation(st.signed);
  }

  // The attempted mask comes from the store's accepted account state. A
  // press, a speculative local sound and a queued request never count here.
  confirmation(count = this.take.status().signed) {
    const { take, room } = this;
    const unsigned = take.practice || room.offline;
    const devnet = room.state.cluster === 'devnet';
    const local = devnet
      ? 'MagicBlock Asia devnet'
      : room.state.cluster === 'local-rpc'
        ? 'Local MagicBlock ER'
        : 'Local MagicSVM';
    const pending = take.pending.size;
    const status = unsigned ? 'offline' : pending ? 'pending' : count ? 'confirmed' : 'ready';
    const vm = room.state.cluster === 'local';
    const duration = unsigned ? null : tapDuration(room.state.cluster, take.latestTap);
    const ms = duration === null ? '' : duration.toFixed(vm ? 3 : 2) + ' ms';
    if (count && !unsigned) {
      const engine = devnet ? 'MagicBlock Asia' : vm ? 'MagicSVM' : 'Local MagicBlock ER';
      text(this.statusHint, ms ? engine + ' · ' + (vm ? 'Execution ' : 'RPC ') + ms : local);
    }
    const label = unsigned
      ? take.practice
        ? 'Practice · Unsigned'
        : room.challenge
          ? 'Practice race'
          : 'Practice'
      : ms && !vm
        ? `ER · ${count} signed · ${Math.round(duration)} ms`
        : `${devnet ? 'Devnet' : 'Local'} · ${count} signed`;
    const detail = unsigned
      ? 'Unsigned practice. No inputs submitted.'
      : `${local} · ${count} signed taps confirmed${pending ? ' · ' + pending + ' pending' : ''}${ms ? (vm ? ' · Latest VM execution ' : ' · Latest operator RPC confirmation ') + ms : ''}`;
    for (const node of [this.signed, this.compactSigned]) {
      if (node.dataset.status === status && node.title === detail) continue;
      text(node, label);
      node.title = detail;
      node.setAttribute('aria-label', detail);
      node.setAttribute('role', 'img');
      node.dataset.status = status;
      if (status === 'confirmed' && count > (this.confirmed ?? count) && !this.roll.quiet)
        node.animate?.([{ opacity: 0.55 }, { opacity: 1 }], { duration: 175 });
    }
    this.confirmed = count;
  }

  nod(face, rival = false) {
    if (!face || this.roll.quiet) return;
    const sign = rival ? 1 : -1;
    face.animate?.(
      [
        { transform: 'none' },
        { transform: `translateY(-3%) rotate(${sign * 6}deg) scale(1.075)`, offset: 0.33 },
        { transform: 'none' },
      ],
      { duration: 239, easing: 'ease-out' },
    );
  }
  gain(change) {
    this.cut.hidden = false;
    this.cut.innerHTML = `<span>${this.isScore ? '+' + change + ' pts' : '−' + credits(change) + ' cr'}</span>`;
    const stamp = ++this.drop;
    if (!this.roll.quiet) {
      this.nod(this.playerFace);
      this.pricePop?.cancel();
      this.pricePop = this.amount.animate?.(
        [{ transform: 'scale(1.065)' }, { transform: 'scale(1)' }],
        { duration: 215, easing: 'ease-out' },
      );
    }
    this.later(() => {
      if (this.drop === stamp) this.cut.hidden = true;
    }, 476);
  }

  streak(combo) {
    if (this.comboValue === combo) return;
    const before = this.comboValue;
    this.comboValue = combo;
    this.roll.combo = combo;
    text(this.combo, combo);
    this.combo.parentElement.dataset.streak = String(combo >= 8);
    const heat = String(Math.floor(combo / 8));
    if (this.game.dataset.heat !== heat) this.game.dataset.heat = heat;
    const charged = combo === 0 ? 0 : ((combo - 1) % 8) + 1;
    for (const [i, mark] of this.charges.entries()) mark.classList.toggle('filled', i < charged);
    // A late spectator or a reconnect doesn't trigger an old milestone.
    if (combo && combo % 8 === 0 && combo - before === 1) {
      if (!this.take.watch) {
        const index = this.take.codes.findLastIndex((v) => v !== null);
        this.onStreak?.(index, combo);
      }
      this.callout.innerHTML = `<div>${icon('bolt', 18)} ${combo === 32 ? 'Full combo' : combo + '× combo'}</div>`;
      if (!this.isScore && !this.room.challenge && !this.roll.quiet) {
        const chips = document.createElement('span');
        chips.className = 'coin-shower';
        chips.setAttribute('aria-hidden', 'true');
        chips.innerHTML = '<i></i><i></i><i></i>';
        this.ticket.append(chips);
        this.later(() => chips.remove(), 835);
      }
      const banner = this.callout.firstChild;
      this.later(() => banner.remove(), 825);
    }
  }

  hitKey(lane) {
    const now = performance.now(),
      button = this.keys[lane];
    this.activeKeys[lane] = now;
    this.roll.illuminate(lane, now);
    button.classList.add('active');
    this.later(() => {
      if (this.activeKeys[lane] === now) button.classList.remove('active');
    }, 138);
  }
  grade(index, grade, delta, detail = null) {
    const lane = this.record.lanes[index];
    const st = this.take?.status();
    this.roll.burst(lane, grade, performance.now(), st?.combo ?? 0);
    if (this.take?.watch) this.hitKey(lane);
    const tag = ['Miss', 'Good', 'Perfect'][grade];
    const hint =
      detail ??
      (!this.prefs.captions
        ? ''
        : !grade
          ? (this.take?.missHint(index) ?? '')
          : delta == null || Math.abs(delta) <= 32
            ? ''
            : delta < 0
              ? 'Early'
              : 'Late');
    const cut = st && st.points - this.points === grade ? this.displayValue - st.quote.total : 0;
    const bonus = this.isScore
      ? `+${grade} pt${grade > 1 ? 's' : ''}`
      : cut > 0
        ? '−' + credits(cut) + ' cr'
        : '';
    this.line.innerHTML = `<span class="strike-grade grade-${grade}"><b>${tag}</b>
      ${hint ? `<small>${esc(hint)}</small>` : ''}${grade && bonus ? `<em>${bonus}</em>` : ''}</span>`;
    this.until = performance.now() + 450;
  }
  updateTime(elapsed) {
    const { duration, count, practice, watch } = this.take;
    const remaining = duration - cap(elapsed, 0, duration);
    const left = Math.ceil(remaining / 1000);
    if (left !== this.lastLeft) {
      text(this.time, '0:' + pad(left, 2));
      this.lastLeft = left;
    }
    const index = cap(Math.floor(elapsed / BEAT), -1, count - 1);
    if (this.rival) {
      // Compare only completed windows. A late but valid hit should never
      // put the reader behind a rival whose note is still in play.
      const current = cap(Math.floor((elapsed + BEAT / 2) / BEAT), 0, count);
      const closed = current < count && hasAttempt(this.take.run, current) ? current + 1 : current;
      const price = this.room.challenge.prices[closed];
      if (price !== this.buyer) {
        if (price < this.buyer) this.nod(this.rivalFace, true);
        this.rival.innerHTML = stageCredits(price);
        this.buyer = price;
      }
      if (this.compared !== closed) {
        const earned = this.take.run.notes.slice(0, closed).reduce((sum, n) => sum + pointsOf(n), 0);
        const gap = price - receiptPrice(this.take.record, earned).total;
        const leader = this.room.challenge.takeId
          ? 'Replay'
          : this.room.challenge.rival
            ? 'Friend'
            : 'Buyer';
        text(this.margin, gap === 0 ? 'Tied' : gap > 0 ? 'You lead' : leader + ' leads');
        if (closed)
          text(
            this.statusHint,
            gap === 0
              ? 'Same price'
              : (gap > 0 ? 'Ahead by ' : 'Behind by ') + credits(Math.abs(gap)) + ' cr',
          );
        this.ticket.dataset.leader = gap === 0 ? 'tie' : gap > 0 ? 'player' : 'rival';
        this.compared = closed;
      }
    }
    if (index !== this.lastPoint) {
      // The strip anticipates the next boundary with a short, composited
      // transition. It is corrected from the clock at each half-second.
      const fraction = cap((index + 1) / count, 0, 1);
      const transition = Math.max(0, (index + 1) * BEAT - elapsed);
      this.meter.style.transitionDuration = transition + 'ms';
      this.meter.style.transform = `scaleX(${fraction})`;
      text(
        this.meterType,
        index < 0
          ? 'Get ready'
          : watch
            ? 'Watching'
            : practice
              ? 'Practice'
              : pad(index + 1, 2) + ' / ' + count,
      );
      this.history[this.lastPoint]?.classList.remove('current');
      this.spots[this.lastPoint]?.classList.remove('current');
      this.lastPoint = index;
      if (index >= 0) {
        this.history[index].classList.add('current');
        this.spots[index]?.classList.add('current');
        this.noteDisplay.innerHTML = this.notes[index];
        this.head.style.setProperty('--note', index);
        this.head.style.setProperty(
          '--position',
          (this.spots[index].getAttribute('cy') * 100) / 95 + '%',
        );
        text(this.source, dollars(this.record.prices[index], this.record.asset));
        followGroove(this.arm, (index + 1) / count);
      }
    }
    if (elapsed < 0) {
      const number = Math.ceil(-elapsed / BEAT);
      if (number !== this.lastCount) {
        this.counter.hidden = false;
        this.counter.classList.toggle('wide', number > 4);
        this.counter.innerHTML = '<span>' + (number > 4 ? 'Ready' : number) + '</span>';
        this.lastCount = number;
        if (!watch && !this.until) {
          const lane = this.record.lanes[0];
          this.line.innerHTML = `<span class="lead-key" style="--key:${KEYSKIN[lane]}">First key ${shape(lane, 18)}<b>${KEYS[lane]}</b></span>`;
        }
      }
    } else if (!this.counter.hidden) {
      this.counter.hidden = true;
      if (!this.until) this.line.textContent = '';
    }
    if (this.until && performance.now() > this.until) {
      this.until = 0;
      this.line.textContent = '';
    }
  }

  idle() {
    if (this.phase === 'ready' || this.phase === 'loading') {
      this.roll.draw(this.record, 0, null, { ready: true });
    }
  }
  still() {
    if (this.take) this.roll.draw(this.record, this.lastElapsed ?? 0, this.take);
    else this.idle();
  }
  draw(elapsed) {
    this.lastElapsed = elapsed;
    if (this.budget.frame(performance.now())) this.roll.lighten();
    this.updateTime(elapsed);
    this.harmony?.update(elapsed);
    this.roll.draw(this.record, elapsed, this.take);
  }
  close() {
    this.pricePop?.cancel();
    this.timers.forEach((id) => clearTimeout(id));
    this.timers.clear();
    if (this.budget && !this.take?.watch) recordTiming(this.budget);
    this.roll.close();
  }
}
