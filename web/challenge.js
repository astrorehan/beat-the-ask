import { challengeFor } from './story.js';

// A practice take has no author or signature. Only the original sale and
// its rules are authenticated. Keep one set of timings, no nested replies,
// claimed grades, display strings, prices or account activity.
const format = 'bta.challenge.v1';
export function readChallenge(edition, checked, value) {
  const { story, r, verified } = checked;
  const notes = value?.notes;
  if (
    !story ||
    value?.format !== format ||
    value.mint !== r.mint ||
    value.sale !== edition.links.lead ||
    !verified.get(value.sale)?.check.sale?.played ||
    Object.keys(value).length !== 4 ||
    !Array.isArray(notes) ||
    notes.length !== 32 ||
    !Array.from(notes).every((n) => Number.isInteger(n) && n >= 0 && n <= 181) ||
    !notes.some(Boolean)
  )
    throw Error('Invalid practice take. Use the original challenge PNG for this sale.');
  return challengeFor(story, r, [...notes]);
}

export function newChallenge(edition, checked, notes) {
  const payload = {
    format,
    mint: checked.r.mint,
    sale: edition.links.lead,
    notes: Array.from(notes),
  };
  return { payload, race: readChallenge(edition, checked, payload) };
}
