import { STYLES } from '../shared/rules.js';

// Accompaniment follows the chart, not the shop, owner, asking price or
// title. A re-pressing of the same score can always recover its sound.
// scripts/music.mjs checks these keys against the actual house catalog.
export const RECORDINGS = [
  {
    id: 'afterglow',
    chart: '2/0/32010321211002330022133132321010',
    style: 'French house',
    feature: 'Soul vocals',
    parts: ['pluck', 'piano', 'guitar'],
    album: true,
  },
  {
    id: 'orbit',
    chart: '0/2/01332210310232013321210033220101',
    style: 'Ambient breaks',
    feature: 'Strings',
    parts: ['felt', 'rhodes', 'guitar'],
    album: true,
  },
  {
    id: 'tide',
    chart: '1/1/00132321310102230012323100132231',
    style: 'City pop',
    feature: 'Alto sax',
    parts: ['rhodes', 'guitar', 'piano'],
    album: true,
  },
  {
    id: 'bloom',
    chart: '2/0/23302101001123323200213100112323',
    style: 'Boogie',
    feature: 'Rhodes',
    parts: ['rhodes', 'guitar', 'piano'],
    album: true,
  },
  {
    id: 'lap',
    chart: '0/2/10012332212001332133210021120033',
    style: 'French house',
    feature: 'Disco guitar',
    parts: ['pluck', 'piano', 'guitar'],
    album: true,
  },
  {
    id: 'velour',
    chart: '1/1/11233200100132323322110020101323',
    style: 'Lo-fi jazz',
    feature: 'Grand piano',
    parts: ['felt', 'guitar', 'rhodes'],
    album: true,
  },
  {
    id: 'signal',
    chart: '2/1/10102233002323110011232301102233',
    style: 'UK garage',
    feature: 'Cut-up keys',
    parts: ['rhodes', 'piano', 'guitar'],
    album: true,
  },
  {
    id: 'shift',
    chart: '0/2/32301201001122332301013203312210',
    style: 'Dark disco',
    feature: 'Fuzz guitar',
    parts: ['guitar', 'piano', 'rhodes'],
    album: true,
  },
];

const charts = new Map(RECORDINGS.map((track) => [track.chart, track]));
export function recording({ asset, mix, lanes }) {
  return lanes?.length === 32 ? charts.get([asset, mix, lanes.join('')].join('/')) : undefined;
}
export function soundStyle(record) {
  return recording(record)?.style ?? STYLES[record.mix];
}
export const INSTRUMENTS = {
  pluck: 'Electric guitar',
  guitar: 'Guitar',
  piano: 'Grand piano',
  felt: 'Soft piano',
  rhodes: 'Rhodes',
};

// A live or archive pressing outside the eight studio charts is arranged
// from its own lanes. No network recording, title or wallet selects notes.
const PRESSINGS = [
  { id: 'neon', feature: 'Guitar hook', parts: ['pluck', 'piano', 'guitar'] },
  { id: 'velvet', feature: 'Rhodes', parts: ['rhodes', 'guitar', 'piano'] },
  { id: 'night', feature: 'Grand piano', parts: ['felt', 'rhodes', 'guitar'] },
].map((profile, i) => ({ ...profile, style: STYLES[i], generated: true, album: true }));

export function arrangement(score) {
  if (
    !Number.isInteger(score?.asset) ||
    score.asset < 0 ||
    score.asset > 2 ||
    !Number.isInteger(score.mix) ||
    score.lanes?.length !== 32
  )
    return;
  return recording(score) ?? PRESSINGS[score.mix];
}

export function playableAlbum(score, library) {
  const track = arrangement(score);
  return !!track?.album && (track.generated || library.has(track.id + '-full'));
}
