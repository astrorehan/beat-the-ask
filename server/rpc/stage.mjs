import { RuleError } from '../codec.mjs';

// Single-mint demonstration. No arbitrary programs, delegation targets,
// transfers, token issuance, bank actions or operator wallet RPCs via HTTP.
export function limitStage(shop) {
  const allowed = new Set(['join', 'start', 'finish', 'buy']);
  const authorize = shop.authorize.bind(shop),
    prepare = shop.prepare.bind(shop);
  let turns = 0,
    stopped = false;
  function check({ action, serial, params, actor }) {
    if (stopped)
      throw new RuleError('Room paused. Check the last receipt before continuing.', 'Paused');
    if (
      !allowed.has(action) ||
      (action === 'join' ? serial !== null : serial !== 1) ||
      (action === 'buy' && params?.played !== true) ||
      (action === 'finish' && ![0, 1].includes(params?.mode))
    )
      throw new RuleError('This room only accepts a played turn, pass or purchase.', 'Scope', 403);
    const r = shop.read(shop.entry(1));
    if (r.trades) throw new RuleError('This edition has sold.', 'Sold');
    if (action === 'join' && shop.market().members.length >= 3)
      throw new RuleError('Both guest seats are taken.', 'Capacity');
    if (action === 'start' && turns >= 4)
      throw new RuleError('All four turns have been used.', 'Capacity');
    if (action === 'buy' && (r.run.player !== actor || !r.run.attempted))
      throw new RuleError('Confirm a tap before buying.', 'Score');
  }
  shop.prepare = async (input) => {
    check(input);
    return prepare(input);
  };
  // The authorize step runs inside the serialized write queue. Recheck
  // here as another signed proposal can arrive during network confirmation.
  shop.authorize = (approval) => {
    const entry = authorize(approval);
    check(entry);
    if (entry.action === 'start') turns++;
    return entry;
  };
  // Accept at most one signed request per beat, including concurrent
  // submissions. A timeout can hide a confirmed transaction. Never rebroadcast.
  const spent = new Set();
  const approveTap = shop.authorizeTap.bind(shop);
  shop.authorizeTap = (input) => {
    const request = approveTap(input);
    const r = shop.read(shop.entry(1));
    if (r.trades || r.run.until <= shop.now()) throw new RuleError('Turn closed.', 'Expired');
    const key = [input.revision, input.startsAt, input.index].join('.');
    if (spent.has(key)) throw new RuleError('This beat was already submitted.', 'Attempt');
    spent.add(key);
    return request;
  };
  const queue = shop.queue.bind(shop);
  shop.queue = (fn) =>
    queue(async () => {
      if (stopped) throw new RuleError('Room paused. Check your receipt.', 'Paused');
      try {
        return await fn();
      } catch (error) {
        // Block later work before the queue advances, including already queued taps.
        if (!(error instanceof RuleError)) {
          stopped = true;
          shop.onChange('state');
        }
        throw error;
      }
    });
  const previous = shop.state.bind(shop);
  shop.state = () => ({ ...previous(), stage: { turns, stopped, limit: 4 } });
  return shop;
}
