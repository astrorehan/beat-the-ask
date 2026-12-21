import { decodePress, guestFormat } from './shared-cut.js';
import { arcadeFormat, arcadePacket, restoreTake, validPart } from './arcade-file.js';

// Race and duet use a fixed catalog digest plus one or two 32-byte parts.
// The separate press format also carries a bounded, unsigned chart.
const invalid = () => {
  throw Error('Invalid practice link. Ask for the full link or the original arcade PNG.');
};
const pattern = /^#(race|duet)=v1\.([0-9a-f]{64})\.([A-Za-z0-9_-]{43})(?:\.([A-Za-z0-9_-]{43}))?$/;

function pack(notes) {
  if (!validPart(notes)) invalid();
  return btoa(String.fromCharCode(...notes))
    .slice(0, -1)
    .replaceAll('+', '-')
    .replaceAll('/', '_');
}
function unpack(data) {
  const bytes = atob(data.replaceAll('-', '+').replaceAll('_', '/') + '=');
  const notes = Array.from(bytes, (c) => c.charCodeAt(0));
  if (pack(notes) !== data) invalid();
  return notes;
}

export function practiceFragment(entry) {
  const { format, cut, turn, notes, helper } = arcadePacket(entry);
  if (format === guestFormat) {
    decodePress(cut);
    if (![0, 1, 2].includes(turn)) invalid();
    return `#press=v1.${cut}.${turn}.${pack(notes)}${turn === 2 ? '.' + pack(helper) : ''}`;
  }
  if (!/^[0-9a-f]{64}$/.test(cut) || ![0, 1, 2].includes(turn)) invalid();
  const mode = turn === 1 ? 'duet' : 'race';
  return `#${mode}=v1.${cut}.${pack(notes)}${turn === 2 ? '.' + pack(helper) : ''}`;
}

export function openPractice(fragment, records) {
  if (typeof fragment !== 'string' || fragment.length > 520) invalid();
  if (fragment.startsWith('#press=')) {
    const m =
      /^#press=v1\.([A-Za-z0-9_-]{52,410})\.([0123])(?:\.([A-Za-z0-9_-]{43}))?(?:\.([A-Za-z0-9_-]{43}))?$/.exec(
        fragment,
      );
    if (!m || m[0] !== fragment) invalid();
    const [, cut, mode, notes, second] = m;
    const turn = Number(mode);
    if ((turn === 2) !== !!second || (turn === 3) === !!notes) invalid();
    if (turn === 3) return { record: decodePress(cut, records), turn, imported: true };
    return restoreTake(
      {
        format: guestFormat,
        cut,
        turn,
        notes: unpack(notes),
        helper: second ? unpack(second) : null,
      },
      records,
    );
  }
  if (fragment.length > 161) invalid();
  const match = pattern.exec(fragment);
  if (!match || match[0] !== fragment) invalid();
  const [, mode, cut, part, second] = match;
  if (mode === 'duet' && second) invalid();
  return restoreTake(
    {
      format: arcadeFormat,
      cut,
      turn: mode === 'duet' ? 1 : second ? 2 : 0,
      notes: unpack(part),
      helper: second ? unpack(second) : null,
    },
    records,
  );
}

// File URLs can reveal a local username and cannot work on another device.
// For downloaded copies use the same fragment as a pasteable arcade code.
export function practiceLink(entry, here = location) {
  return arcadeAddress(practiceFragment(entry), here);
}

export function arcadeAddress(code, here) {
  const local = /^(?:127(?:\.\d{1,3}){3}|(?:[\w-]+\.)*localhost|\[::1\])$/.test(here.hostname);
  const path = here.pathname;
  const arcade = /\/(?:Arcade|arcade|Beat-the-Ask-Arcade)\.html$/.test(path)
    ? path
    : /^\/(?:index\.html|turntable\.html|example\.html|devnet\.html)?$/.test(path)
      ? '/arcade.html'
      : /\/record\/Afterglow(?:-Devnet|-First)?\.html$/.test(path)
        ? path.slice(0, path.lastIndexOf('/record/')) + '/Arcade.html'
        : null;
  const href = /^https?:$/.test(here.protocol) && arcade ? here.origin + arcade + code : null;
  return { code, href, local };
}
