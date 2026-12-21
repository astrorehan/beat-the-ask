import { BEAT, KEYS, credits } from '../shared/rules.js';
import { action, esc, icon, magicIcon, pad, tool } from './ui.js';
import { attr, one, panel } from './pieces.js';

// Available only on the pinned devnet edition, after openEdition has checked
// all three receipts. The base-layer commit is separate from each ER tap.
export function tapProofView({ count, median }) {
  const cue = `<span class="proof-caption">${magicIcon(19)}MagicBlock <span data-proof-cue>Inspect ${count} signed taps</span>${icon('right', 15)}</span>
    <span class="proof-scale" data-median="${median}"><b></b><i aria-hidden="true"></i><span>${BEAT} ms beat</span></span>`;
  return `${action('inspect-tap', cue, 'proof-cue', 'aria-haspopup="dialog" aria-controls="modal"')}
    <dialog id="modal" aria-labelledby="dialog-title">
      ${panel(
        'Signed tap',
        `
        <div class="proof-turns" role="group" aria-label="Recorded performance">
          ${one('tap-turn', 'Helper', '', 'outline', attr('turn', 'pass'))}
          ${one('tap-turn', 'Buyer', '', 'outline', attr('turn', 'b'))}
        </div>
        <div class="proof-seek">
          ${tool('tap-prev', 'left', 'Previous signed tap', 'round')}
          <label><span data-proof-beat></span><input type="range" min="1" max="32" step="1" value="1" aria-label="Inspect beat"></label>
          ${tool('tap-next', 'right', 'Next signed tap', 'round')}
        </div>
        <div class="proof-note" data-proof-note></div>
        <p>MagicBlock Asia used the adjusted tap time for the score. Operator time runs from signing to rollup confirmation. It excludes the player’s connection and Solana finality.</p>
        <details class="tap-bytes">
          <summary>Transaction &amp; signatures</summary>
          <dl data-proof-ids></dl>
        </details>
        <div class="proof-actions">
          ${one('hear-tap', 'Play from here', 'play', 'primary')}
          ${one('receipt', 'Receipt JSON', 'download', 'outline')}
        </div>`,
        { eyebrow: 'Scripted replay · Devnet', classes: 'tap-proof' },
      )}
    </dialog>`;
}

export class TapProof {
  constructor(root, checked, links, roads) {
    this.cue = root.querySelector('[data-proof-cue]');
    this.summary = this.cue.textContent;
    this.scale = root.querySelector('.proof-scale');
    this.dialog = root.querySelector('#modal');
    this.range = this.dialog.querySelector('input');
    this.range.addEventListener('input', () => this.select(this.turn, this.range.valueAsNumber));
    this.lanes = checked.r.lanes;
    this.roads = roads;
    this.rows = {
      pass: checked.verified.get(links.backing),
      b: checked.verified.get(links.lead),
    };
    // A later direct resale has no performance of its own. Keep the
    // signed taps and payout on the purchase which recorded this duet.
    this.sale = checked.story.sale;
  }
  follow(side, beat, idle) {
    this.cue.closest('button').hidden = side === 'jam' || side === 'friend';
    this.current = { side: side === 'pass' ? 'pass' : 'b', beat: idle ? 1 : beat || 1 };
    const hit = !idle && beat && this.rows[side]?.check.beats[beat - 1];
    this.cue.textContent = hit
      ? `Inspect ${side === 'pass' ? 'helper' : 'buyer'} tap ${pad(beat, 2)}`
      : this.summary;
    const ms = hit ? hit.proof.rpcMs : Number(this.scale.dataset.median);
    this.scale.querySelector('b').textContent = (hit ? 'Rollup ' : 'Median ') + ms.toFixed(2) + ' ms';
    this.scale.style.setProperty('--duration', beatWidth(ms));
  }
  open(turn = this.current.side, beat = this.current.beat) {
    this.select(turn, beat);
    this.dialog.showModal();
    this.dialog.scrollTop = 0;
    this.range.focus({ preventScroll: true });
  }
  select(turn, beat) {
    const { dialog, range, lanes } = this;
    if (!Object.hasOwn(this.rows, turn) || !Number.isInteger(beat) || beat < 1 || beat > 32) return;
    const row = this.rows[turn];
    const hit = row.check.beats.find((value) => value.beat === beat);
    if (!hit) return;
    const { lane, offset, points, proof } = hit;
    this.turn = turn;
    this.beat = beat;
    const wanted = KEYS[lanes[beat - 1]];
    const amount = this.roads[turn][beat].amount;
    const previous = this.roads[turn][beat - 1].amount;
    const grade = lane === wanted ? ['Miss', 'Good', 'Perfect'][points] : 'Wrong key';
    const timing = offset ? `${Math.abs(offset)} ms ${offset < 0 ? 'early' : 'late'}` : 'On time';
    const role = turn === 'pass' ? 'Helper' : 'Buyer';
    const label = role + ' · Beat ' + pad(beat, 2) + ' / 32';
    range.value = beat;
    range.setAttribute('aria-valuetext', label + ', ' + lane + ', ' + grade);
    for (const button of dialog.querySelectorAll('[data-turn]'))
      button.setAttribute('aria-pressed', String(button.dataset.turn === turn));
    dialog.querySelector('[data-proof-beat]').textContent = label;
    dialog.querySelector('[data-do=tap-prev]').disabled = beat === 1;
    dialog.querySelector('[data-do=tap-next]').disabled = beat === 32;
    const measure = (label, value) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;
    dialog.querySelector('[data-proof-note]').innerHTML = `
      <strong>${lane} · ${grade} <small>${points} / 2 pts</small></strong>
      <dl>${measure('Target key', wanted)}${measure('Adjusted timing', timing)}
      ${measure('Offer', credits(previous) + ' → ' + credits(amount) + ' cr')}
      ${measure('Rollup slot', proof.slot)}
      ${measure('Operator time', proof.rpcMs + ' ms')}</dl>
      <div class="proof-budget" style="--duration:${beatWidth(proof.rpcMs)}">
        <i aria-hidden="true"></i>
        <span>${beatComparison(proof.rpcMs)}</span>
      </div>
      <dl>${measure('Solana devnet · Whole sale', credits(this.sale.price) + ' cr')}
      ${measure('Seller + helper', credits(this.sale.price - this.sale.reward) + ' + ' + credits(this.sale.reward) + ' cr')}</dl>`;
    dialog.querySelector('[data-proof-ids]').innerHTML =
      measure('MagicBlock transaction', proof.transaction) +
      measure('Guest public key', row.p.actor) +
      measure('Guest signature on this tap', proof.guestSignature);
    dialog.querySelector('[data-do=receipt]').dataset.receipt = row.receipt.signature;
  }
}

const beatWidth = (ms) => Math.min(100, (ms / BEAT) * 100) + '%';
function beatComparison(ms) {
  const delta = Math.round(ms * 100) - BEAT * 100;
  if (!delta) return `Exactly one ${BEAT} ms beat`;
  return `${(Math.abs(delta) / 100).toFixed(2)} ms ${delta < 0 ? 'shorter' : 'longer'} than one ${BEAT} ms beat`;
}
