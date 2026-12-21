import { BEAT, credits } from '../shared/rules.js';
import { amountFor, oneMoreBeat } from '../shared/coach.js';
import { icon, pad } from './ui.js';
import { colorKey, FORMS } from './market.js';
import { takeMix } from './duet.js';
import { rememberRound } from './personal.js';

export function reviewRound(r, scope) {
  const personal = rememberRound(r, scope);
  const passing = !!scope.passing;
  const suggestion = oneMoreBeat(r, { passing, goal: scope.goal });
  return { personal, suggestion, passing };
}

export function coachPanel(r, review) {
  if (!review) return '';
  const { personal, suggestion: s, passing } = review;
  const score = (n) => (r.ask ? credits(amountFor(r, n, passing)) + ' cr' : n + '/64');
  const best = personal.improved ? 'New best' : 'Best';
  const history = `<span class="beat-history">${personal.previous !== null ? 'Last ' + score(personal.previous) + ' · ' : ''}<b>${best} ${score(personal.best)}</b></span>`;
  if (!s)
    return `<div class="beat-lesson flawless">${icon('trophy', 16)} Every beat perfect ${history}</div>`;
  const gain =
    s.total === null
      ? '+' + (s.improved - s.points) + ' pt' + (s.grade ? '' : 's')
      : s.passing
        ? 'Next start ' + score(s.improved)
        : s.result === 'beat'
          ? 'Win at ' + score(s.improved)
          : s.result === 'tie'
            ? 'Tie at ' + score(s.improved)
            : 'Save ' + credits(s.saving) + ' cr';
  return `<div class="beat-lesson" data-beat="${s.beat}">
    <div class="beat-context"><b>One more beat</b>${history}</div>
    <button type="button" class="beat-compare" data-do="one-beat" aria-pressed="false"
      aria-label="Compare four beats as played and if perfect. Beat ${s.beat}, ${s.key}, ${FORMS[s.lane]}, ${s.issue}. ${gain}.">
      <span class="beat-number">#${pad(s.beat, 2)} ${colorKey(s.lane)} <span>${s.issue}</span></span>
      <span class="beat-impact">Perfect → <b>${gain}</b></span>
      <span class="beat-audio">${icon('play', 13)}<span>Compare</span></span>
    </button>
  </div>`;
}

const seconds = BEAT / 1000;
export function clip(pcm, start) {
  const first = Math.round(pcm.sampleRate * start * seconds);
  const last = first + Math.round(pcm.sampleRate * 4 * seconds);
  return {
    sampleRate: pcm.sampleRate,
    left: pcm.left.subarray(first, last),
    right: pcm.right.subarray(first, last),
  };
}

export function comparisonMixes(record, { suggestion: s, passing }, actual) {
  if (actual) return [actual, { ...actual, lead: s.notes }];
  // With no hits a purchase can promote the helper to lead. For a lesson
  // freeze the duet roles, so the two excerpts differ by just our one note.
  const improved = { ...record, run: { ...record.run, points: s.improved, notes: s.notes } };
  const after = takeMix(improved, passing ? 'pass' : 'run');
  const before = { ...after, [passing ? 'backing' : 'lead']: record.run.notes };
  return [before, after];
}

// Two four-beat excerpts, scheduled against one audio clock. Only a copy
// gets a different note. No input, settlement, score, export or timer changes.
export class BeatComparison {
  constructor(deck) {
    this.deck = deck;
    this.token = 0;
  }
  stop() {
    this.token++;
    cancelAnimationFrame(this.frame);
    for (const source of this.sources ?? []) source.stop(0.015);
    this.sources = null;
    if (this.button) {
      this.button.setAttribute('aria-pressed', 'false');
      this.button.removeAttribute('aria-busy');
      this.button.removeAttribute('data-hear');
      this.button.querySelector('.beat-audio').innerHTML = icon('play', 13) + '<span>Compare</span>';
      this.button.closest('.take-main')?.querySelector('.current')?.classList.remove('current');
      this.button = null;
    }
  }
  async play(button, record, review, actual = null) {
    const { deck } = this;
    const { suggestion: s } = review;
    if (!s) return;
    this.stop();
    if (!deck.volume) throw Error('Turn sound on to compare the two takes.');
    deck.ensure();
    const token = this.token;
    this.button = button;
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-pressed', 'true');
    const label = button.querySelector('.beat-audio');
    label.innerHTML = '<span class="loader"></span>';
    try {
      const draws = comparisonMixes(record, review, actual);
      const parts = await Promise.all(draws.map((take) => deck.cache.get(take)));
      if (this.token !== token) return;
      if (!button.isConnected) return this.stop();
      button.removeAttribute('aria-busy');
      const start = deck.clock + 0.035,
        duration = 4 * seconds;
      this.sources = [];
      for (const [i, pcm] of parts.entries())
        this.sources.push(deck.part(clip(pcm, s.start), { at: start + i * duration, fade: 0.012 }));
      const track = button.closest('.take-main')?.querySelectorAll('.grade-strip i');
      let last = -1;
      const follow = () => {
        if (this.token !== token) return;
        const now = deck.outputNow() - start;
        if (!button.isConnected || now >= 2 * duration) return this.stop();
        const beat = Math.max(0, Math.floor(now / seconds));
        if (last !== beat) {
          track?.[s.start + (last % 4)]?.classList.remove('current');
          track?.[s.start + (beat % 4)]?.classList.add('current');
          if (beat === 0 || (beat >= 4 && last < 4)) {
            const message = beat < 4 ? 'As played' : 'If perfect';
            button.dataset.hear = beat < 4 ? 'actual' : 'perfect';
            label.innerHTML = icon('pause', 13) + '<span>' + message + '</span>';
          }
          last = beat;
        }
        this.frame = requestAnimationFrame(follow);
      };
      follow();
    } catch (error) {
      if (token !== this.token) return;
      this.stop();
      throw error;
    }
  }
}
