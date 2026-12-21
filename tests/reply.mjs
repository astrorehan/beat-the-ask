import { insertMusic } from '../web/sleeve-file.js';
import { openEdition } from '../web/edition.js';
import { newChallenge } from '../web/challenge.js';

// Deliberately unrelated pixels. Only the digest-checked artwork from the
// verified copy may be shown. Loading a screenshot alone is insufficient.
const pixel = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
export async function sampleReply(page) {
  const { edition, cover } = JSON.parse(await page.locator('#pressing').textContent());
  const checked = await openEdition(edition);
  const { payload: challenge } = newChallenge(edition, checked, Array(32).fill(91));
  const pack = (overrides) => {
    const bytes = insertMusic(pixel, {
      format: 'bta.png.v1',
      edition,
      cover,
      challenge: { ...challenge, ...overrides },
    });
    return { name: 'Reply.png', mimeType: 'image/png', buffer: Buffer.from(bytes) };
  };
  return { valid: pack({}), invalid: pack({ points: 64 }), edition, cover };
}
