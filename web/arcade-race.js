import { credits, offerTrail } from '../shared/rules.js';

// Reuse the exact house offer and any original assist. A second player
// can race a duet on equal terms, even after other records were played.
export function replayTarget({ id, record }, original) {
  const base = { ...original, assist: record.assist };
  const { ask, minimum, assist } = base;
  const prices = offerTrail(ask, minimum, assist.points, record.run.notes).map((beat) => beat.amount);
  const goal = prices.at(-1);
  const label = (goal === minimum ? 'Match ' : 'Beat ') + credits(goal) + ' cr';
  return { base, prices, goal, label, rival: 'Replay', takeId: id };
}
export function raceSummary(race, total) {
  const gap = race.goal - total;
  const opponent = 'Take #' + race.takeId;
  return {
    won: gap >= 0,
    title: gap > 0 ? 'You win!' : gap === 0 ? 'Price matched' : 'Replay wins',
    detail:
      opponent +
      ' · ' +
      credits(race.goal) +
      ' cr. ' +
      (gap === 0
        ? 'Same offer.'
        : 'You finished ' + credits(Math.abs(gap)) + ' cr ' + (gap > 0 ? 'lower.' : 'higher.')),
  };
}
