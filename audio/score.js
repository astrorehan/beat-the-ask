// 8 bars at 120 BPM. Each contiguous pair of bars contains eight prices.
// Four related voicings keep the order of the four keys audible as the
// harmony moves through Am7, Fmaj7, Cmaj9 and a suspended G6.
import { BEAT, LENGTH, strikeDelta, pointsOf } from '../shared/rules.js';

export const SAMPLE_RATE = 48000;
export const SAMPLES = (LENGTH * SAMPLE_RATE) / 1000;
export const MELODY = [
  [67, 69, 72, 76],
  [64, 69, 72, 76],
  [64, 67, 72, 76],
  [67, 69, 72, 74],
];
export const HARMONY = [
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [55, 60, 64, 71],
  [55, 57, 62, 64],
];
export const BASS = [33, 29, 36, 31];
export const TRANSPOSE = [3, -2, 0]; // BTC, ETH, SOL
export const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
export const atBar = (i) => Math.floor(i / 4) % 4;

export function pitch(asset, index, lane) {
  return MELODY[atBar(index)][lane] + TRANSPOSE[asset];
}
export function noteName(midi) {
  return (
    ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][midi % 12] +
    (Math.floor(midi / 12) - 1)
  );
}
export function answer(asset, index, lane, code, second = false) {
  if (!code) return null;
  const shift = strikeDelta(code);
  const beat = BEAT * index;
  // Two human performances are interleaved without displacing the source.
  // Keep the timing in 2 ms steps on-chain. At 1/10 of its raw deviation
  // each answer stays at least 89 ms from its neighbour.
  const time = beat + (second ? 375 : 250) + shift * 0.1;
  const note = pitch(asset, index, (lane + (second ? 3 : 1)) % 4);
  const midi = second ? note - (lane === 0 ? 12 : 0) : note + (lane === 3 ? 12 : 0);
  const grade = pointsOf(code);
  return { index, lane, midi, time, grade, shift, second };
}

export function keepCut(record, take, prior = null) {
  const { lead, backing } = record;
  if (!take?.points && !prior?.points) return { lead, backing };
  const next = take?.points ? take : prior;
  const partner = [prior, lead, backing].find((p) => p?.points > 0 && p.player !== next.player);
  return { lead: next, backing: partner };
}
export function voicesFor(r, side = 'a') {
  if (side === 'b') return { lead: r.lead, backing: r.backing };
  // A pass is the first part of a duet. Keep its backing instrument,
  // pitch and offbeat position even when it is the only player audible.
  if (side === 'assist') return { backing: r.assist };
  if (side === 'pass') return { backing: r.run };
  if (side === 'run') return keepCut(r, r.run, r.ask ? r.assist : null);
  if (side === 'backing') return { backing: r.assist?.points ? r.assist : r.lead };
  return {};
}
export function soundData(record, side = 'a') {
  const { lead, backing } = voicesFor(record, side);
  return {
    asset: record.asset,
    mix: record.mix,
    lanes: record.lanes,
    lead: lead?.points ? lead.notes : null,
    backing: backing?.points ? backing.notes : null,
  };
}
export function songKey(data) {
  return [
    data.mix,
    data.asset,
    data.lanes.join(''),
    data.lead?.join('.'),
    data.backing?.join('.'),
    data.stem ?? 'mix',
  ].join('/');
}
export const STEMS = { rhythm: 'Rhythm', market: 'Market', lead: 'Lead', reply: 'Reply' };
export function soloPart(data, stem) {
  if (!stem) return data;
  if (
    !Object.hasOwn(STEMS, stem) ||
    (stem === 'lead' && !data.lead) ||
    (stem === 'reply' && !data.backing)
  )
    throw Error('Choose a part on this side.');
  return {
    ...data,
    stem,
    lead: stem === 'lead' ? data.lead : null,
    backing: stem === 'reply' ? data.backing : null,
  };
}
export function performance(data) {
  const music = [];
  for (let index = 0; index < data.lanes.length; index++) {
    const lane = data.lanes[index];
    const a = answer(data.asset, index, lane, data.lead?.[index]);
    const b = answer(data.asset, index, lane, data.backing?.[index], true);
    if (a) music.push(a);
    if (b) music.push(b);
  }
  return music;
}
