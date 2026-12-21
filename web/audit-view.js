import { BEAT, credits } from '../shared/rules.js';
import { action, esc, icon } from './ui.js';
import { saleAudit } from './sale-audit.js';

// Every number is recomputed from this opened edition. Only the pinned
// devnet sale links to this view. All 64 controls open the same tap proof.
export function auditView(edition, checked) {
  const audit = saleAudit(checked, edition.links);
  const { rows, timings, changes, slowest } = audit;
  const role = (turn) => (turn === 'pass' ? 'Helper' : 'Buyer');
  const strip = (turn) => {
    const bars = rows
      .filter((x) => x.turn === turn)
      .map((row) => {
        const time = row.rpcMs.toFixed(2);
        const label =
          role(turn) +
          ' beat ' +
          row.beat +
          ', ' +
          time +
          ' ms, ' +
          row.lane +
          ', ' +
          row.points +
          ' of 2 points';
        return `<button type="button" data-do="inspect-sample" data-sample="${turn}" data-beat="${row.beat}"
        tabindex="${row.beat === 1 ? 0 : -1}" aria-haspopup="dialog" aria-label="${label}" title="${label}" style="--rpc:${Math.min(100, Math.max(2, (row.rpcMs / BEAT) * 100)).toFixed(2)}%"
        ${row.transaction === slowest.transaction ? 'data-longest' : ''}><i></i></button>`;
      })
      .join('');
    return `<div class="audit-line"><b>${role(turn)}</b><div class="audit-bars" role="toolbar" aria-label="${role(turn)} confirmation times">${bars}</div></div>`;
  };
  const field = (title, value) => `<span><small>${title}</small><b>${value}</b></span>`;
  return `<section class="sale-audit" aria-label="Devnet sale analysis">
    <div class="audit-latency">
      <h3>64 taps on MagicBlock Asia</h3>
      <div class="audit-facts">
        ${field('Median', timings.median.toFixed(2) + ' ms')}
        ${field('95th percentile', timings.p95.toFixed(2) + ' ms')}
        ${field('Slowest', timings.worst.toFixed(2) + ' ms')}
      </div>
      <p>From operator signing to rollup confirmation. ${audit.confirmedWithinBeat} of ${timings.count} took less than one ${BEAT} ms beat. Excludes the player’s connection and Solana finality.</p>
      <div class="audit-scroll" role="group" aria-label="Select a bar to inspect a signed tap. Use left and right arrows to change beats.">
        ${strip('pass')}${strip('b')}
      </div>
      <div class="audit-tools"><small>Select a bar to inspect</small>
      ${action('inspect-sample', icon('info', 16) + 'Inspect slowest · ' + role(slowest.turn) + ' beat ' + slowest.beat, 'audit-slowest', `data-sample="${slowest.turn}" data-beat="${slowest.beat}" aria-haspopup="dialog"`)}</div>
    </div>
    <div class="audit-book">
      <h3>Where the ${credits(audit.paid)} credits went</h3>
      <table>
        <thead><tr><th scope="col">Guest</th><th scope="col">Before</th><th scope="col">After</th><th scope="col">Change</th></tr></thead>
        <tbody>${changes.map((row) => `<tr><th scope="row">${esc(row.role)}</th><td>${credits(row.before)}</td><td>${credits(row.after)}</td><td>${row.delta > 0 ? '+' : ''}${credits(row.delta)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">Total</th><td>${credits(audit.deposited)}</td><td>${credits(audit.deposited)}</td><td>0</td></tr></tfoot>
      </table>
      <p>First purchase · Test credits. The 64 tap transactions reported ${audit.feesLamports} lamports in network fees on MagicBlock. Solana base transactions have separate costs.</p>
      <p>Reproduce offline with <code>npm run evidence</code>.</p>
    </div>
  </section>`;
}

// A keyboard user can skip a set of 32 controls in one Tab. Arrow
// navigation and pointer selection share the same signed tap dialog.
export function bindAudit(root, signal) {
  for (const row of root.querySelectorAll('.audit-bars')) {
    const buttons = Array.from(row.children);
    const focus = (button) => {
      for (const b of buttons) b.tabIndex = button === b ? 0 : -1;
    };
    row.addEventListener('focusin', (evt) => focus(evt.target), { signal });
    row.addEventListener(
      'keydown',
      (evt) => {
        if (evt.altKey || evt.ctrlKey || evt.metaKey || evt.shiftKey) return;
        const selected = buttons.indexOf(evt.target);
        const next = {
          ArrowLeft: selected - 1,
          ArrowRight: selected + 1,
          Home: 0,
          End: buttons.length - 1,
        };
        if (!Object.hasOwn(next, evt.key)) return;
        evt.preventDefault();
        const index = (next[evt.key] + buttons.length) % buttons.length;
        buttons[index].focus({ preventScroll: true });
      },
      { signal },
    );
  }
}
