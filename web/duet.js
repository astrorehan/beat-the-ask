import { soundData } from '../audio/score.js';
import { arrangement, INSTRUMENTS } from '../audio/catalog.js';
import { offerTrail } from '../shared/rules.js';

// Keep the buyer's timing, market and arrangement identical on both sides of
// the comparison. The no-helper version is never written into a recording.
export function buyerMix(record, side = 'b') {
  return { ...soundData(record, side), backing: null };
}

export function soloOffers({ ask, minimum, notes }) {
  return offerTrail(ask, minimum, 0, notes);
}

export function canCompare(r) {
  return !!(r.ask && r.run.points && r.assist?.points && r.assist.player !== r.run.player);
}

// On an empty Side B the first visitor can buy with their solo, or
// leave that same performance in the backing part for the next guest.
export function canHearPass(r) {
  return !!(r.ask && r.run?.points && !r.assist?.points && !r.lead?.points && !r.backing?.points);
}

export function partName(r, backing = false) {
  const instrument = arrangement(r)?.parts[backing ? 2 : 1];
  if (instrument === 'piano' || instrument === 'felt') return 'Piano';
  return INSTRUMENTS[instrument] ?? (backing ? 'Pass' : 'Solo');
}

export function takeLabel(r, side, offerPass = false) {
  if (offerPass) return side === 'a' ? 'Market' : partName(r, side === 'pass');
  if (!canCompare(r)) return side === 'a' ? 'Side A' : 'Side B';
  return { a: 'Market', buyer: 'Solo', run: 'Duet' }[side];
}

export function takeMix(r, side) {
  return side === 'buyer' ? buyerMix(r, 'run') : soundData(r, side);
}

// An audible timestamp lags behind the audio context. Reuse the scheduled
// origin on a live switch so repeated crossfades cannot rewind the song.
export function mixStart(previous, clock, paused = 0) {
  if (!previous) return { offset: paused >= 15.99 ? 0 : Math.max(0, paused) };
  const loops = previous.loop
    ? Math.floor(Math.max(0, clock - previous.origin) / previous.length)
    : 0;
  return { at: previous.origin + loops * previous.length };
}
