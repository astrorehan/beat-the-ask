import { BEAT } from './rules.js';

// The operator records RPC confirmation to 0.01 ms and local VM execution
// to 0.001 ms. Keep the original precision through the median calculation.
export function latencyStats(samples, scale = 100) {
  if (!Array.isArray(samples) || !samples.length) throw Error('Expected at least one timing sample.');
  if (!Number.isSafeInteger(scale) || scale < 1) throw Error('Invalid timing scale.');
  const ordered = Array.from(samples, (time) => {
    const value = Math.round(time * scale);
    if (!Number.isFinite(time) || time < 0 || !Number.isSafeInteger(value))
      throw Error('Invalid operator timing.');
    return value;
  }).sort((a, b) => a - b);
  const n = ordered.length;
  // Average the two central values before rounding half up.
  const middle = ordered[Math.floor((n - 1) / 2)] + ordered[Math.floor(n / 2)];
  return {
    count: n,
    median: Math.round(middle / 2) / scale,
    p95: ordered[Math.ceil(n * 0.95) - 1] / scale,
    worst: ordered.at(-1) / scale,
  };
}

// A MagicSVM execution excludes signing and networking. It cannot stand
// in for a missing MagicBlock RPC confirmation, or vice versa.
export function tapDuration(cluster, tx) {
  if (tx?.cluster !== cluster || tx?.label !== 'tap' || tx.target !== 'ephemeral') return null;
  const ms =
    cluster === 'local'
      ? tx.runtimeMs
      : cluster === 'local-rpc' || cluster === 'devnet'
        ? tx.rpcMs
        : null;
  return Number.isFinite(ms) && ms >= 0 && Number.isSafeInteger(Math.round(ms * 1000)) ? ms : null;
}

// A late spectator or a resumed tab may have the score but only part of
// the timing history. In that case wait for the full receipt.
export function turnTimings(cluster, taps, signed) {
  if (!signed || taps?.length !== signed) return null;
  const seen = new Set();
  const durations = [];
  for (const tap of taps) {
    const ms = tapDuration(cluster, tap);
    if (ms === null || !tap.signature || seen.has(tap.signature)) return null;
    seen.add(tap.signature);
    durations.push(ms);
  }
  const vm = cluster === 'local';
  return {
    ...latencyStats(durations, vm ? 1000 : 100),
    vm,
    confirmedWithinBeat: vm ? null : durations.filter((ms) => ms < BEAT).length,
  };
}

export function tapMeasurements(checked, links) {
  const rows = [];
  const unique = new Set();
  for (const [turn, id] of [
    ['pass', links.backing],
    ['b', links.lead],
  ]) {
    const receipt = checked.verified.get(id);
    if (!receipt || receipt.check.beats.length !== 32)
      throw Error('Expected a complete two-player take.');
    const transactions = new Map(receipt.p.taps.map((row) => [row.signature, row]));
    for (const [index, hit] of receipt.check.beats.entries()) {
      const { rpcMs, transaction, slot } = hit.proof;
      const tx = transactions.get(transaction);
      if (
        !tx ||
        unique.has(transaction) ||
        hit.beat !== index + 1 ||
        tx.slot !== slot ||
        tx.target !== 'ephemeral' ||
        !Number.isSafeInteger(tx.networkFee) ||
        tx.networkFee < 0 ||
        !Number.isFinite(rpcMs) ||
        tx.rpcMs !== rpcMs
      )
        throw Error('Missing or repeated tap observation.');
      unique.add(transaction);
      rows.push({
        turn,
        beat: hit.beat,
        lane: hit.lane,
        offset: hit.offset,
        points: hit.points,
        rpcMs,
        slot,
        transaction,
        fee: tx.networkFee,
      });
    }
  }
  const timings = latencyStats(rows.map((row) => row.rpcMs));
  const slowest = rows.reduce((max, row) => (row.rpcMs > max.rpcMs ? row : max));
  return { rows, timings, slowest };
}
