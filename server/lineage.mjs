import { price } from '../shared/rules.js';

// A shop-wide feed is deliberately short. Each *musical or ownership*
// change points to the preceding receipt for this mint instead. No new file,
// account, network request or growing array on the tap path.
export function head(item) {
  if (item.story) return item.story;
  const id = item.evidence.latest;
  if (!id) return null;
  // A pre-upgrade shop may already have trades. Don't turn missing links
  // into claims about its past, or invent intermediate wallet transfers.
  return { id, count: 1, moves: 0, wallets: 0, partial: id !== item.evidence.press };
}

export function previousTake(item, previous = head(item)) {
  if (!previous) return null;
  const { lead, backing, assist } = item.evidence;
  return { latest: previous.id, lead, backing, assist };
}

export function milestone(item, action, before, record, mode) {
  if (!item) return;
  let kind = action;
  if (action === 'finish') {
    if (record.assist.points > before.assist.points) kind = 'pass';
    else if (mode === 2) kind = 'cut';
    else return; // cancelled or released
  }
  const prior = head(item);
  const changesHands = ['buy', 'gift', 'sendToken'].includes(kind);
  const progress = {
    count: (prior?.count ?? 0) + 1,
    moves: (prior?.moves ?? 0) + Number(changesHands),
    wallets: (prior?.wallets ?? 0) + Number(kind === 'sendToken'),
    partial: prior?.partial ?? false,
  };
  const destination = kind === 'sendToken' ? item.externalOwner : undefined;
  const feed = { kind };
  if (kind === 'pass') {
    const amount = (r) => price(r.ask, r.minimum, r.assist.points).publicPrice;
    Object.assign(feed, { from: amount(before), to: amount(record), points: record.assist.points });
  }
  return {
    feed,
    progress,
    signed: { ...progress, kind, destination, previous: previousTake(item, prior) },
  };
}
