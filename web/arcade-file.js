import { decodePress, guestFormat } from './shared-cut.js';
import { review, price } from '../shared/rules.js';

// Only a catalog reference and the two note streams travel. Always derive
// prices, song details, illustrations and scores from this copy of the arcade.
export const arcadeFormat = 'bta.arcade.v1';

export function arcadePacket({ record, turn }) {
  return {
    format: record.sharedCut ? guestFormat : arcadeFormat,
    cut: record.sharedCut ?? record.cut,
    turn,
    notes: record.run.notes,
    helper: turn === 2 ? record.assist.notes : null,
  };
}

// The recipient adds a second part at this public offer. A rematch
// instead challenges the first player's private offer at the original ask.
export function handoffPrice(record) {
  return price(record.ask, record.minimum, record.run.points).publicPrice;
}

// Arcade files retain the first run verbatim. Route its notes to the
// same voice they will occupy after handoff, without editing that run.
export function playbackRecord({ record, turn }) {
  return turn === 1 ? { ...record, lead: null, backing: record.run } : record;
}

export function validPart(notes) {
  return (
    Array.isArray(notes) &&
    notes.length === 32 &&
    Array.from(notes).every((value) => Number.isInteger(value) && value >= 0 && value <= 181) &&
    notes.some(Boolean)
  );
}
function part(notes, player) {
  if (!validPart(notes)) throw Error('Invalid arcade notes. Use the original playable PNG.');
  return { player, notes: [...notes], points: review(notes).points };
}

export function restoreTake(packet, records) {
  if (packet?.format === 'bta.png.v1')
    throw Error('This is a signed record. Open it in the record player or the shop.');
  if (
    ![arcadeFormat, guestFormat].includes(packet?.format) ||
    Object.keys(packet).length !== 5 ||
    typeof packet.cut !== 'string' ||
    ![0, 1, 2].includes(packet.turn) ||
    (packet.turn !== 2 && packet.helper !== null)
  )
    throw Error('Choose a playable PNG saved from the offline arcade.');
  const base =
    packet.format === guestFormat
      ? decodePress(packet.cut, records)
      : records.find((record) => record.cut === packet.cut);
  if (!base) throw Error('This pressing is not in your arcade. Use the same edition of the game.');
  const duet = packet.turn === 2;
  const run = part(packet.notes, duet ? 'second' : 'first');
  const assist = duet ? part(packet.helper, 'first') : base.assist;
  return {
    record: { ...base, run, lead: run, assist, backing: assist },
    turn: packet.turn,
    imported: true,
  };
}
