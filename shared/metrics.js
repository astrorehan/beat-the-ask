// Durations come from the store's signed receipts. They describe the time
// spent signing, sending and waiting for confirmation at the operator.
// Chain slots, input offsets and transaction finality are independent.
export function latencyStats(samples) {
  if (!Array.isArray(samples) || !samples.length) throw Error('Expected at least one timing sample.');
  const ordered = Array.from(samples, (time) => {
    const value = Math.round(time * 100);
    if (!Number.isFinite(time) || time < 0 || !Number.isSafeInteger(value))
      throw Error('Invalid operator timing.');
    return value;
  }).sort((a, b) => a - b);
  const n = ordered.length;
  // Input precision is hundredths of a millisecond. For an even sample
  // count, average the two central values before rounding half up.
  const middle = ordered[Math.floor((n - 1) / 2)] + ordered[Math.floor(n / 2)];
  return {
    count: n,
    median: Math.round(middle / 2) / 100,
    p95: ordered[Math.ceil(n * 0.95) - 1] / 100,
    worst: ordered.at(-1) / 100,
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
