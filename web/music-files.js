import { soundData, STEMS } from '../audio/score.js';
import { waveBytes } from '../audio/wav.js';
import { midiBytes } from '../audio/midi.js';
import { pad } from './ui.js';
import { saveBlob } from './pieces.js';

export const filename = (r) =>
  'BTA-' +
  pad(r.serial) +
  '-' +
  (r.title.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'Record');
export function cutName(side) {
  return (
    {
      a: 'Side-A',
      b: 'Side-B',
      assist: 'Assist',
      pass: 'Passed-Take',
      buyer: 'Buyer-Without-Helper',
      friend: 'Challenge',
      jam: 'My-Jam',
    }[side] ?? 'Recording'
  );
}
export function saveMusic(record, score, side, type, pcm) {
  const title = filename(record) + '-' + cutName(side) + (score.stem ? '-' + STEMS[score.stem] : '');
  const wave = type === 'wav';
  if (!wave && type !== 'mid') throw Error('Choose WAV or MIDI.');
  const bytes = wave ? waveBytes(pcm) : midiBytes(score, { title, mint: record.mint });
  saveBlob(new Blob([bytes], { type: wave ? 'audio/wav' : 'audio/midi' }), title + '.' + type);
}
export async function downloadMusic(deck, record, side, type, override = null) {
  const data = override ?? soundData(record, side);
  const pcm = type === 'wav' ? await deck.cache.get(data) : null;
  saveMusic(record, data, side, type, pcm);
}
