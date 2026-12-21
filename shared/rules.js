// The program is authoritative. This module replays its rules for clients,
// previews and offline receipts. All amounts use integer hundredths of a credit.
export const BEAT = 500;
export const LENGTH = 32 * BEAT;
export const COUNT_IN = 2500;
export const HOLD = 40000;
export const IDLE = 6000;
export const FEED_FRESH_MS = 2400;
export const LAMPORTS_PER_UNIT = 100;
export const GIFT = 38400;
export const KEYS = ['D', 'F', 'J', 'K'];
export const ASSETS = ['BTC', 'ETH', 'SOL'];
export const STYLES = ['Neon house', 'Velvet funk', 'Night drive'];
export const PROGRAM_ID = '5Smyi5zdYYnWKL6aP8NH49vu4jgrKkHSjCVP1gdQMrfP';

export const validListing = (ask, minimum) =>
  Number.isInteger(ask) &&
  Number.isInteger(minimum) &&
  minimum >= 100 &&
  ask <= 100000 &&
  ask - minimum >= 200 &&
  ask % 100 === 0 &&
  minimum % 100 === 0;

export function credits(units, trim = true) {
  const text = (units / 100).toFixed(2);
  return trim && text.endsWith('.00') ? text.slice(0, -3) : text;
}

export function price(ask, minimum, assist = 0, points = 0, payHelper = true) {
  const sale = (start) => start - Math.floor(((start - minimum) * points) / 64);
  const publicPrice = ask - Math.floor(((ask - minimum) * assist) / 128);
  const total = sale(publicPrice);
  const extra = sale(ask) - total;
  const helper = payHelper ? Math.floor(extra / 10) : 0;
  return {
    publicPrice,
    total,
    extra,
    helper,
    seller: total - helper,
    saved: ask - total,
    personal: publicPrice - total,
  };
}

// The playable chart and its human-readable explanation share one set
// of ranking and boundary decisions. The SBF implementation is in rhythm.rs.
export function chart(prices) {
  return rankedChart(prices);
}

export function noteOrigins(prices) {
  const details = [];
  const lanes = rankedChart(prices, details);
  return details.map((entry, i) => ({ ...entry, lane: lanes[i] }));
}

function rankedChart(prices, details) {
  if (prices.length !== 32 || prices.some((p) => !Number.isSafeInteger(p) || p <= 0))
    throw Error('Expected 32 positive oracle prices.');
  const result = [];
  for (let i = 0; i < 32; i += 8) {
    const order = [0, 1, 2, 3, 4, 5, 6, 7].sort(
      (a, b) => prices[i + a] - prices[i + b] || ((5 * a + 3) % 8) - ((5 * b + 3) % 8),
    );
    for (let j = 0; j < 8; j++) {
      const rank = order.indexOf(j);
      result.push(rank >> 1);
      if (details)
        details.push({
          index: i + j,
          rank: rank + 1,
          original: rank >> 1,
          tied: order.some((k) => k !== j && prices[i + k] === prices[i + j]),
          swaps: [],
        });
    }
    if (i === 0) continue;
    for (let j = i; j < i + 2; j++) {
      if (result[j] === result[j - 1] && result[j] === result[j - 2]) {
        let target = j;
        let distance = 4;
        for (let k = j + 1; k < i + 8; k++) {
          const d = Math.abs(result[j] - result[k]);
          if (d > 0 && d < distance) {
            target = k;
            distance = d;
          }
        }
        [result[target], result[j]] = [result[j], result[target]];
        if (details) {
          details[j].swaps.push(target);
          details[target].swaps.push(j);
        }
      }
    }
  }
  return result;
}

export function strikeDelta(code) {
  return code ? 2 * (code - 91) : null;
}

export function pointsOf(code) {
  return !code ? 0 : Math.abs(strikeDelta(code)) <= 90 ? 2 : 1;
}

// Price at the start and after each beat, including rests and misses.
export function offerTrail(ask, minimum, assistance, pattern) {
  const trail = [{ points: 0, amount: price(ask, minimum, assistance, 0).total }];
  let points = 0;
  for (const note of pattern) {
    points += pointsOf(note);
    const amount = price(ask, minimum, assistance, points).total;
    trail.push({ points, amount });
  }
  return trail;
}

export function review(notes) {
  let perfect = 0,
    good = 0,
    combo = 0,
    best = 0;
  for (const note of notes) {
    const points = pointsOf(note);
    if (points === 2) perfect++;
    if (points === 1) good++;
    combo = points ? combo + 1 : 0;
    best = Math.max(best, combo);
  }
  return { perfect, good, best, missed: notes.length - perfect - good, points: perfect * 2 + good };
}

export function encodeStrike(delta, correct) {
  if (!correct || Math.abs(delta) > 180) return 0;
  return 91 + Math.sign(delta) * Math.ceil(Math.abs(delta) / 2);
}

export function runUntil(run) {
  if (!run?.startsAt) return 0;
  return run.attempted ? run.startsAt + LENGTH + HOLD : run.startsAt - COUNT_IN + IDLE;
}

// Exact byte layout checked by authenticate_tap in program/src/rhythm.rs.
export function tapIntent(program, record, revision, startsAt, index, lane) {
  if (program.length !== 32 || record.length !== 32) throw Error('Invalid tap address.');
  const m = new Uint8Array(92);
  const view = new DataView(m.buffer);
  m.set(new TextEncoder().encode('BEATTHEASK:T1:'));
  m.set(program, 14);
  m.set(record, 46);
  view.setUint32(78, revision, true);
  view.setBigUint64(82, BigInt(startsAt), true);
  m[90] = index;
  m[91] = lane;
  return m;
}
