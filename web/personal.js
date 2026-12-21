import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';
import { review } from '../shared/rules.js';

const key = 'bta.bests.v1';
let fallback = [];
const valid = (n) => Number.isInteger(n) && n >= 0 && n <= 64;
const hash = (value) => bytesToHex(sha256(utf8ToBytes(JSON.stringify(value))));
// Only anonymous fingerprints and scores persist here. Different source
// markets, backing parts, goals and guests never compete for the same best.
export function scoreKey(r, { mode, actor = '', operator = '', goal = null }) {
  return hash([
    mode,
    actor,
    operator,
    // A shared practice pressing has no mint. The same 32 lanes can
    // come from many price series, including an official catalog cut.
    r.sharedCut ?? r.mint,
    r.serial,
    r.asset,
    r.mix,
    r.firstMs,
    r.lanes,
    r.ask,
    r.minimum,
    r.assist?.points || 0,
    r.assist?.points ? r.assist.notes : null,
    goal,
  ]);
}

function read(storage) {
  try {
    const saved = JSON.parse((storage ?? localStorage).getItem(key) ?? '[]');
    if (Array.isArray(saved))
      return saved
        .filter(
          (row) =>
            row &&
            /^[a-f0-9]{64}$/.test(row.key) &&
            valid(row.last) &&
            valid(row.best) &&
            row.last <= row.best &&
            (row.previous === null || valid(row.previous)) &&
            (row.before === null || valid(row.before)) &&
            (row.id === null || Number.isSafeInteger(row.id)),
        )
        .slice(0, 64);
  } catch {}
  return fallback;
}

// Called on confirmation of a finished, locally played round only. Returning
// to a signed offer in a second tab is the same round, not a new attempt.
export function rememberRound(record, scope, storage) {
  const records = read(storage);
  const group = scoreKey(record, scope);
  const prior = records.find((row) => row.key === group);
  const points = review(record.run.notes).points;
  const id = scope.mode === 'shop' ? record.run.startsAt : null;
  const same = !!id && prior?.id === id;
  const previous = same ? prior.previous : (prior?.last ?? null);
  const before = same ? prior.before : (prior?.best ?? null);
  const best = Math.max(points, before ?? 0);
  const row = { key: group, id, last: points, best, previous, before };
  if (!prior?.id || !id || id >= prior.id) {
    fallback = [row, ...records.filter((other) => other.key !== group)].slice(0, 64);
    try {
      (storage ?? localStorage).setItem(key, JSON.stringify(fallback));
    } catch {}
  }
  return { previous, best, improved: before !== null && points > before };
}
