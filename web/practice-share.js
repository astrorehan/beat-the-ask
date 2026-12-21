import { credits, price } from '../shared/rules.js';
import { esc } from './ui.js';
import { attr, one } from './pieces.js';
import { practiceLink } from './arcade-link.js';
import { handoffPrice } from './arcade-file.js';
import { copyText } from './dialogs.js';

// Shared by the arcade, shop invitations and the signed player's practice
// race. The text box remains selectable even if the clipboard is blocked.
export function practiceShare(entry) {
  const { record: r, turn } = entry;
  const { href, code, local } = practiceLink(entry);
  const title =
    turn === 1
      ? entry.imported
        ? 'Finish this duet'
        : 'Finish my duet'
      : entry.imported
        ? 'Race this take'
        : 'Race my take';
  const amount =
    turn === 1
      ? handoffPrice(r)
      : price(r.ask, r.minimum, turn === 2 ? r.assist.points : 0, r.run.points).total;
  const target = turn === 1 ? 'Start at' : amount === r.minimum ? 'Match' : 'Beat';
  const help = !href
    ? 'Paste the code in the arcade under My takes → Open code.'
    : local
      ? 'This address opens locally. On another device, paste it in the arcade under My takes → Open code.'
      : 'Open the link to play the same notes in the arcade.';
  return `<section class="practice-share">
    <h3>${title}</h3>
    ${r.sharedCut ? '<p class="hint">Guest pressing · The code includes the title and 32 prices.</p>' : ''}
    <p>${target} <strong>${credits(amount)} cr</strong> · Unsigned practice</p>
    <div class="copybox">
      <input type="text" readonly aria-label="${title} · ${href ? 'Practice link' : 'Practice code'}" value="${esc(href || code)}" data-invite-text>
      ${one('copy-invite', href ? 'Copy link' : 'Copy code', 'copy', 'outline', attr('type', href ? 'link' : 'code'))}
    </div>
    <p class="hint">${help}</p>
    ${one('share-card', 'Share playable card', 'share', 'outline full social-open', attr('track', entry.id) + attr('serial', r.serial) + attr('proof', r.proof?.latest))}
  </section>`;
}

export async function copyPractice(button) {
  const input = button.closest('.practice-share').querySelector('[data-invite-text]');
  try {
    await copyText(input.value);
    return 'Practice ' + button.dataset.type + ' copied.';
  } catch {
    input.focus();
    input.select();
    throw Error('Select and copy the highlighted practice ' + button.dataset.type + '.');
  }
}
