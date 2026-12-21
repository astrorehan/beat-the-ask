import { RuleError } from './codec.mjs';
import { price, LENGTH } from '../shared/rules.js';

export const SESSION_MS = 180_000;

// Only a deliberate request can create a local house pressing. The next
// listener reuses the same mint, even during an interruption to the feed.
export function openSession(shop, expected) {
  if (shop.rt.cluster !== 'local') throw new RuleError('Instant Play only.', 'Mode', 403);
  const now = shop.now();
  const latest = [...shop.records.values()].findLast((item) => item.session);
  if (latest?.session.until > now) return { serial: shop.read(latest).serial };
  if (expected !== (latest?.mint ?? null))
    throw new RuleError('Check the latest session.', 'Revision', 409);
  const book = shop.market();
  shop.checkLivePress(book, 2);
  const count = [...shop.records.values()].filter((item) => item.session).length;
  const item = shop.housePress(
    {
      title: 'SOL Session ' + String(count + 1).padStart(2, '0'),
      asset: 2,
      mix: count % 3,
      artwork: [3, 1, 6, 2, 5, 7, 4, 0][count % 8],
      ask: 12800,
      minimum: 6400,
    },
    'press',
  );
  item.session = { until: now + SESSION_MS, captured: book.tape.at(-1).ms, leaders: [], rounds: 0 };
  shop.persist();
  shop.onChange('state');
  return { serial: shop.read(item).serial };
}

// Rank only confirmed, completed turns during the original listing.
// A later resale or overdub cannot change the original session's results.
export function rankSession(session, before, actor, at, receipt) {
  if (
    !session ||
    !before?.ask ||
    before.trades ||
    before.run.player !== actor ||
    before.run.startsAt >= session.until ||
    at < before.run.startsAt + LENGTH ||
    at >= before.run.until ||
    !before.run.attempted
  )
    return;
  const { points } = before.run;
  const offer = price(before.ask, before.minimum, before.assist.points, points).total;
  const old = session.leaders.find((row) => row.actor === actor);
  session.rounds++;
  if (old && old.offer <= offer) return;
  session.leaders = [
    ...session.leaders.filter((row) => row !== old),
    { actor, offer, points, receipt },
  ]
    .sort((a, b) => a.offer - b.offer)
    .slice(0, 3);
}
