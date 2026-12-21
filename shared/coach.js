import { KEYS, price, strikeDelta, review, pointsOf } from './rules.js';

// Apply one edit to a copy. Recompute from the final score with the same
// terms, so the integer division matches even a fractional last credit.
export function amountFor(record, points, passing = false) {
  const { ask, minimum, assist } = record;
  if (!ask) return null;
  return passing
    ? price(ask, minimum, points).publicPrice
    : price(ask, minimum, assist?.points ?? 0, points).total;
}

export function oneMoreBeat(record, { passing = false, goal = null } = {}) {
  const notes = record.run.notes;
  const { points } = review(notes);
  const total = amountFor(record, points, passing);
  let choice = null;
  for (let i = 0; i < notes.length; i++) {
    const grade = pointsOf(notes[i]);
    if (grade === 2) continue;
    const improved = points + 2 - grade;
    const projected = amountFor(record, improved, passing);
    const saving = total === null ? null : total - projected;
    // Prefer the most valuable correction. Break ties at a gap in a
    // played phrase so the four-beat comparison has musical context.
    const start = Math.max(0, Math.min(28, i - 2));
    const context = notes.slice(start, start + 4).filter(Boolean).length;
    const rank = (saving ?? improved - points) * 10 + context;
    if (choice && choice.rank >= rank) continue;
    choice = { i, grade, start, improved, projected, saving, rank };
  }
  if (!choice) return null;
  const { i, grade, start, improved, projected, saving } = choice;
  const lane = record.lanes[i];
  const updated = [...notes];
  updated[i] = 91; // zero timing error in the recorded note format
  return {
    beat: i + 1,
    lane,
    key: KEYS[lane],
    grade,
    start,
    issue: grade === 0 ? 'Miss' : strikeDelta(notes[i]) < 0 ? 'Early' : 'Late',
    notes: updated,
    points,
    improved,
    total,
    projected,
    saving,
    passing,
    result:
      goal !== null && total !== null && total >= goal
        ? projected < goal
          ? 'beat'
          : projected === goal
            ? 'tie'
            : null
        : null,
  };
}
