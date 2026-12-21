import {
  BEAT,
  COUNT_IN,
  HOLD,
  price,
  review,
  encodeStrike,
  pointsOf,
  strikeDelta,
} from '../shared/rules.js';

export const PRACTICE = 8;
export const hasAttempt = (run, index) => ((run.attempted >>> index) & 1) === 1;
export function controlForKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return -1;
  const name = e.key.toUpperCase();
  return name.length === 1 && 'DFJK'.includes(name)
    ? 'DFJK'.indexOf(name)
    : ['KeyD', 'KeyF', 'KeyJ', 'KeyK'].indexOf(e.code);
}
export function nearest(elapsed, count = 32) {
  const i = Math.round(elapsed / BEAT);
  return i < 0 || i >= count || Math.abs(elapsed - i * BEAT) >= BEAT / 2 ? -1 : Math.max(0, i);
}
export function rehearsal(r, now, actor) {
  const startsAt = now + COUNT_IN;
  return {
    ...r,
    run: {
      startsAt,
      player: actor,
      points: 0,
      attempted: 0,
      notes: Array(32).fill(0),
      until: startsAt + PRACTICE * BEAT + HOLD,
      lagMs: 0,
    },
  };
}
export function receiptPrice(record, points = record.run.points) {
  const { assist, ask, minimum, run, owner } = record;
  const payable = assist.player && assist.player !== run.player && assist.player !== owner;
  return price(ask, minimum, assist.points, points, payable);
}

export class Take {
  constructor(record, { practice = false, watch = false } = {}) {
    this.record = record;
    this.run = record.run;
    this.start = this.run.startsAt;
    this.practice = practice;
    this.watch = watch;
    this.count = practice ? PRACTICE : 32;
    this.duration = this.count * BEAT;
    this.pending = new Set();
    this.shown = new Set();
    this.failed = new Set();
    this.tapTransactions = [];
    this.codes = Array(this.count).fill(null);
    // Local feedback is ephemeral. A missed strike is encoded as zero and
    // the signed recording cannot distinguish a wrong key from bad timing.
    this.inputHints = Array(this.count).fill(null);
  }
  acceptsIndex(elapsed) {
    const index = nearest(elapsed, this.count);
    if (index < 0 || this.watch || this.pending.has(index) || hasAttempt(this.run, index)) return -1;
    return index;
  }
  remember(index, lane, elapsed) {
    const delta = Math.round(elapsed - index * BEAT);
    const correct = lane === this.record.lanes[index];
    const input = { delta, correct };
    this.inputHints[index] = input;
    return input;
  }
  missHint(index) {
    const input = this.inputHints[index];
    if (!input) return '';
    if (!input.correct) return 'Wrong key';
    if (input.delta < -180) return 'Too early';
    if (input.delta > 180) return 'Too late';
    return '';
  }
  localStrike(index, lane, elapsed) {
    const { delta, correct } = this.remember(index, lane, elapsed);
    const code = encodeStrike(delta, correct);
    const notes = this.run.notes.slice();
    notes[index] = code;
    const attempted = (this.run.attempted | (1 << index)) >>> 0;
    return this.merge({ ...this.run, notes, attempted, points: review(notes).points });
  }
  practiceReport() {
    if (!this.practice) throw Error('This is not a practice run.');
    const { perfect, good } = review(this.run.notes.slice(0, this.count));
    const done = perfect + good;
    const inputs = this.inputHints.filter(Boolean);
    const times = inputs
      .filter((h) => h.correct)
      .map((h) => h.delta)
      .sort((a, b) => a - b);
    const wrong = inputs.length - times.length;
    let advice = 'Tap one shape as it reaches the line.';
    if (perfect === this.count) advice = 'Every note was perfect. Keep that pulse.';
    else if (wrong >= 2 && wrong >= times.length) advice = 'Match the shape to the key below it.';
    else if (times.length >= 3) {
      const mid = Math.floor(times.length / 2);
      const median = times.length % 2 ? times[mid] : Math.round((times[mid - 1] + times[mid]) / 2);
      const distance = Math.abs(median);
      if (distance >= 55)
        advice =
          median < 0
            ? `About ${distance} ms early. Wait a little longer.`
            : `About ${distance} ms late. Tap a little sooner.`;
      else if (perfect >= 5) advice = 'Good timing. Keep the same pace.';
      else advice = 'Stay steady. One shape every half second.';
    } else if (!inputs.length) advice = 'After four clicks, tap at the white line.';
    const checks = this.inputHints.map((input, i) => ({
      lane: this.record.lanes[i],
      grade: pointsOf(this.run.notes[i]),
      delta: input?.delta ?? null,
      hint: this.missHint(i),
    }));
    return { practice: true, done, advice, checks };
  }
  merge(run, tx) {
    if (
      !run ||
      run.player !== this.run.player ||
      run.startsAt !== this.start ||
      (run.attempted | this.run.attempted) !== (run.attempted | 0)
    )
      return [];
    const updates = [];
    this.run = run;
    this.record = { ...this.record, run };
    for (let index = 0; index < this.count; index++) {
      if (!hasAttempt(run, index)) continue;
      this.pending.delete(index);
      this.failed.delete(index);
      const code = run.notes[index];
      if (this.shown.has(index) && this.codes[index] === code) continue;
      this.shown.add(index);
      this.codes[index] = code;
      updates.push({ index, code, delta: strikeDelta(code), grade: pointsOf(code) });
    }
    // A tap can arrive from both the event stream and its HTTP reply.
    // Only a new accepted state can add an observation to this turn.
    if (updates.length && !this.practice) {
      this.latestTap = tx;
      if (tx) this.tapTransactions.push(tx);
    }
    return updates;
  }
  misses(elapsed) {
    const lost = [];
    for (let i = 0; i < this.count; i++) {
      if (elapsed - i * BEAT < 250) break;
      if (this.shown.has(i) || this.pending.has(i) || hasAttempt(this.run, i)) continue;
      this.codes[i] = 0;
      this.shown.add(i);
      lost.push(i);
    }
    return lost;
  }
  status() {
    const codes = this.codes.filter((c) => c !== null);
    const summary = review(codes);
    const last = codes.lastIndexOf(0);
    return {
      ...summary,
      combo: codes.length - last - 1,
      done: codes.length,
      signed: this.run.notes.reduce((count, code, i) => count + Number(hasAttempt(this.run, i)), 0),
      quote: receiptPrice(this.record),
    };
  }
}
