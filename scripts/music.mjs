import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { RECORDINGS, recording } from '../audio/catalog.js';
import bank from '../audio/instruments.json' with { type: 'json' };

const dir = fileURLToPath(new URL('../audio/records/', import.meta.url));
const files = RECORDINGS.flatMap((track) =>
  track.album ? [track.id, track.id + '-full'] : [track.id],
);
function audio(name) {
  if (!files.includes(name)) throw Error('Unknown accompaniment.');
  return readFileSync(join(dir, name + '.mp3'));
}
export function instruments() {
  const bytes = readFileSync(join(dir, 'instruments.bin'));
  if (bytes.length !== bank.length) throw Error('Unexpected instrument bank size.');
  return { __PLAYER_KIT__: JSON.stringify(bytes.toString('base64')) };
}
export function embeddedRecordings({ albums = false } = {}) {
  return Object.fromEntries(
    files
      .filter((name) => albums || !name.endsWith('-full'))
      .map((name) => [name, audio(name).toString('base64')]),
  );
}
export function albumFor(record) {
  const track = recording(record);
  if (!track?.album) return {};
  const key = track.id + '-full';
  return { [key]: audio(key).toString('base64') };
}
export function copyRecordings(out, records) {
  if (
    records.length !== RECORDINGS.length ||
    records.some((record, i) => recording(record) !== RECORDINGS[i])
  )
    throw Error('The music no longer matches the house charts.');
  const folder = join(out, 'music');
  mkdirSync(folder, { recursive: true });
  for (const name of files) {
    const recording = audio(name);
    writeFileSync(join(folder, name + '.mp3'), recording);
    // Hosted listening copies use only application modules. Keep their
    // connect-src 'none' policy and split the heavy recordings by song.
    writeFileSync(
      join(folder, name + '.js'),
      "export default '" + recording.toString('base64') + "';",
    );
  }
}
