import { auditView } from './audit-view.js';
import { saleAudit } from './sale-audit.js';
import { soundStyle } from '../audio/catalog.js';
import { ASSETS, PROGRAM_ID, credits as amount, KEYS } from '../shared/rules.js';
import { samples, isDaybreak } from '../shared/samples.js';
import {
  songButton,
  action,
  esc,
  icon,
  marketIcon,
  magicIcon,
  skin,
  tool,
  turntable,
  excerpt,
  wordmark,
  portrait,
} from './ui.js';
import { attr, one } from './pieces.js';
import { colorKey, marketPlot, priceNotes, precise, FORMS } from './market.js';
import { saleActions, saleView } from './story.js';
import { tapProofView } from './tap-proof.js';
import { medal, celebrate } from './celebrate.js';

const identifier = (name, value) =>
  `<div class="copy-key"><dt>${name}</dt><dd>${esc(value)}</dd></div>`;
const fileButton = (name, kind) => one(kind, name, 'download', 'outline');
// Only shown after openEdition has checked the pinned public performance.
// Keep Explorer navigation explicit. The player itself runs offline.
function explorer(label, address, path = 'tx') {
  const url =
    'https://explorer.solana.com/' + path + '/' + encodeURIComponent(address) + '?cluster=devnet';
  return `<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${label} on Solana Explorer, devnet">${label}<span aria-hidden="true">↗</span></a>`;
}
function publicLinks(sale) {
  return `<div class="devnet-links" role="group" aria-label="Solana Explorer">
    ${explorer('Delegation', sale.recordDelegation.signature)}
    ${explorer('Settlement', sale.settlement.observedBase.signature)}
  </div>`;
}
function takeLinks(current) {
  if (!current || current === 'custody') return '';
  const item = (id, label) =>
    `<a href="?take=${id}"${current === id ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<nav class="local-takes" aria-label="Local recordings">${item('first', 'First take')}${item('second', 'Final take')}</nav>`;
}
function receiptList(data, checked) {
  const output = [];
  const names = {
    press: 'Pressing',
    lead: 'Lead',
    backing: 'Reply',
    assist: 'Assist',
    latest: 'Latest',
  };
  for (const [signature, part] of checked.verified) {
    const labels = Object.entries(data.links)
      .filter(([, id]) => id === signature)
      .map(([k]) => names[k]);
    const extra = part.check.notes
      ? part.check.notes + ' taps'
      : part.check.transactions + ' transactions';
    const payment = part.check.sale?.quote;
    const detail = payment
      ? `<small>Paid ${amount(payment.total)} cr · Seller ${amount(payment.seller)} cr${payment.helper ? ' · Helper ' + amount(payment.helper) + ' cr' : ''}</small>`
      : '';
    output.push(`<div class="copy-entry"><div>
      <strong>${labels.join(' · ')}</strong><small>${extra} · ${excerpt(part.p.time)}</small>${detail}</div>
      ${one('receipt', 'JSON', 'download', 'outline', attr('receipt', signature))}</div>`);
  }
  return output.join('');
}
function evidence(edition, checked, credits, audit) {
  const { source } = edition;
  const devnet = source.cluster === 'devnet';
  const sale = checked.verified.get(devnet ? edition.links.lead : edition.links.latest).p;
  const trail = samples.devnet.movement;
  return `<details id="evidence" class="copy-details">
    <summary><span>${icon('secure', 20)} ${checked.signatures} signatures checked offline</span> ${icon('down', 19)}</summary>
    <div class="copy-detail-body">
      ${audit ? auditView(audit) : ''}
      ${
        devnet
          ? `<p>Two scripted guests played 32 notes each. The game graded their signed inputs on MagicBlock’s Ephemeral Rollup. The final commit saved the price, balances and buyer’s claim to one escrowed SPL token on Solana devnet.</p>
      <nav aria-label="Open on Solana Explorer" class="devnet-links">
        ${explorer('Program', PROGRAM_ID, 'address')}
        ${explorer('Deployment', samples.devnet.deployment)}
        ${explorer('Record mint', checked.r.mint, 'address')}
        ${explorer('Market delegation', sale.marketDelegation.signature)}
        ${explorer('Record delegation', sale.recordDelegation.signature)}
        ${explorer('Sale commit', sale.settlement.observedBase.signature)}
      </nav>
      <p>That same token went from escrow to the buyer, then to the helper. The helper returned it to escrow and sold it back for 120 test credits. Both parts survived. These links open the public devnet history.</p>
      <nav aria-label="Follow the SPL token on Solana Explorer" class="token-links">
        ${explorer('Withdraw', trail.withdraw)}${explorer('Transfer', trail.transfer)}${explorer('Return', trail.deposit)}${explorer('Relist', trail.relist)}${explorer('Resale', trail.resale)}
      </nav>`
          : isDaybreak(edition)
            ? '<p>Daybreak was pressed locally in MagicSVM. Its 32 SOL/USD readings came from a read-only MagicBlock Asia subscription after a deliberate disconnect. The local receipt records the prices and the press. It cannot prove the upstream feed or the interruption.</p><p>Reproduce with <code>npm run test:feed-break</code>. A fresh run records a different moment.</p>'
            : '<p>The store sealed these local Solana receipts. This player rebuilt the melody from 32 prices and checked any signed inputs against the recorded timing.</p>'
      }
      ${checked.baseCommits ? `<p>The ${devnet ? 'MagicBlock Asia' : 'local MagicBlock'} validator signed ${checked.baseCommits} base-layer transaction${checked.baseCommits === 1 ? '' : 's'}. The signatures and delegated accounts match the receipts.</p>` : ''}
      <div class="copy-entries">${receiptList(edition, checked)}</div>
      <dl>${identifier('Record mint', checked.r.mint)}${identifier('Store key', source.operator)}
       ${identifier('Program', PROGRAM_ID)}${identifier('Program SHA-256', source.binary)}</dl>
      <p>${devnet ? 'This offline check uses the store’s timestamps and signed receipts. To compare them with public accounts and transactions, run <code>npm run devnet:verify</code> in the project.' : 'These receipts describe a past recording. The local store supplies the starting accounts and times. For an independent check, compare its key to a trusted copy and run the project’s verifier with a downloaded JSON file.'} This file cannot transfer the original token or establish its current owner.</p>
    </div>
   </details>
   <details class="copy-details copy-licenses">
    <summary>Music, font and software credits ${icon('down', 19)}</summary><pre>${esc(credits)}</pre>
   </details>`;
}

function raceInvite(rival) {
  if (!rival) return '';
  return `<section class="friend-invite" aria-labelledby="rival-title">
    ${portrait(2)}
    <div><h2 id="rival-title">Offline challenge · ${rival.points}/64</h2>
      <p>Unsigned practice take. Start at ${amount(rival.prices[0])} cr. No credits move.</p></div>
    ${one('race-friend', rival.label, 'play', 'primary')}
  </section>`;
}

function header(silent, devnet) {
  const label = devnet
    ? 'Solana devnet and MagicBlock receipts'
    : 'Local Solana and MagicBlock receipts';
  return `<header class="copy-mast">
    <div class="copy-top">
      <div class="brand">${wordmark}</div>
      <div class="copy-tag">
        ${action('see-proof', marketIcon(2, 21) + magicIcon(21) + '<span>' + (devnet ? 'Devnet receipts' : 'Offline record') + '</span>', 'offline-stamp', 'aria-label="' + label + '" title="View signed receipts"')}
        <button type="button" class="open-another deck-button" data-open-png aria-label="Open file">${icon('folder', 18)} <span>Open file</span></button>
        ${tool('quiet', silent ? 'muted' : 'volume', silent ? 'Turn sound on' : 'Mute sound', 'bare', 21)}
      </div>
    </div>
  </header>`;
}
function transport() {
  return `<div class="copy-mixer">
    <div data-sides role="group" aria-label="Select a mix"></div>
    <div class="copy-controls">
      ${tool('toggle', 'play', 'Play', 'copy-toggle deck-button white-cap', 22)}
      <div class="copy-position"><span data-clock>0:00</span>
        <div class="wave-seek">
          <div class="wave-bars" aria-hidden="true"></div>
          <div class="wave-bars wave-done" aria-hidden="true"></div>
          <input type="range" id="seek" min="0" max="15.99" step=".01" value="0" aria-label="Seek">
        </div>
        <span>0:16</span>
      </div>
      ${tool('loop', 'repeat', 'Repeat', 'bare', 21, 'aria-pressed="false"')}
    </div>
    <div class="solo-now" hidden>
      <span></span>${action('full-mix', 'Full mix', 'text-action')}
    </div>
    <div data-play-price hidden></div>
    <p data-subtitle></p>
  </div>`;
}
function jamButton() {
  return one('jam', 'Play for 16 sec', 'play', 'primary');
}
function replayKeys() {
  const keys = KEYS.map(
    (_, lane) => `<span class="replay-key" data-lane="${lane}">${colorKey(lane)}</span>`,
  ).join('');
  return `<span class="replay-taps" role="img" hidden>
    <span class="replay-keys" aria-hidden="true">${keys}</span>
    <span class="replay-beat"></span><b class="replay-grade"></b>
  </span>`;
}

function inside(r, cut) {
  return `<section class="copy-score">
    <div class="copy-row"><h2>Inside the record</h2><span class="copy-market">${marketIcon(r.asset, 17)} ${cut}</span></div>
    <p>32 market prices set the melody. Drag through the chart to hear each note.</p>
    <div class="copy-title"><b>Market</b><span data-price>${precise(r.prices[0])}</span></div>
    <div class="copy-pattern">
      ${marketPlot(r.prices, r.lanes)}
      <div data-voices></div>
      <i class="copy-needle"></i>
      <input id="playhead" type="range" min="0" max="31" value="0" aria-label="Select a beat">
    </div>
    <div class="copy-source">${r.source === 2 ? 'Live press' : 'Archive press'} · ${excerpt(r.firstMs)}</div>
    ${priceNotes(r)}
    <div class="part-player">
      <div class="copy-title"><b>Hear each part</b><span data-part-label></span></div>
      <div data-parts role="group" aria-label="Listen to the mix or a single part"></div>
      <p>Play or save one part at a time. Choose Full mix to hear them together.</p>
    </div>
  </section>`;
}
function tools(story) {
  return `<section class="copy-tools">
    <div class="copy-jam">
      <h2>Play along</h2>
      <p data-invite></p>
      <div class="keys-demo" role="group" aria-label="Try the four notes">${KEYS.map((key, i) => action('try-note', colorKey(i), 'demo-key', `data-lane="${i}" aria-keyshortcuts="${key}" aria-label="Play ${key}, ${FORMS[i]}"`)).join('')}</div>
      ${story ? jamButton() : ''}
      <p data-outcome role="status" hidden></p>
    </div>
    <div class="copy-saves">
      <h2>Save your mix</h2>
      <div class="mix-choice-label">${icon('waveform', 18)} <span data-mix-label></span></div>
      <div class="save-types">${fileButton('WAV', 'wav')}${fileButton('MIDI', 'mid')}</div>
    </div>
  </section>`;
}
export function recordFace(data, checked, silent) {
  const { r, story } = checked;
  const devnet = data.edition.source.cluster === 'devnet';
  const audit = devnet ? saleAudit(checked, data.edition.links) : null;
  const cut = ASSETS[r.asset] + '/USD';
  const tag = devnet
    ? 'Devnet duet'
    : data.example
      ? 'Sample duet'
      : r.backing.points
        ? 'Duet'
        : r.lead.points
          ? 'Solo take'
          : r.assist.points
            ? 'Shared take'
            : 'First cut';
  const latest = checked.verified.get(data.edition.links.latest);
  const purchase = latest.check.sale;
  const resold = story && purchase && data.edition.links.latest !== data.edition.links.lead;
  const section = story || purchase ? 'sale-story' : 'pressing';
  return `<div class="copy-shell" style="${skin(r.artwork)}">
    ${header(silent, devnet)}
    <div class="copy-body">
      ${raceInvite(checked.rival)}
      <section class="copy-feature ${section}" aria-labelledby="copy-title">
        <div class="copy-hero">
          <div class="copy-art">
            ${turntable(r, data.edition.source.operator)}
          </div>
          <div class="copy-player">
            <div class="copy-id">
              <div class="copy-edition"><b>${icon(r.backing.points ? 'headphones' : 'record', 15)} ${resold ? 'Duet ' + amount(story.quote.total) + ' cr · Resold for ' + amount(purchase.quote.total) + ' cr' : tag}</b>${devnet ? publicLinks(latest.p) : takeLinks(data.take)}</div>
              <h1 id="copy-title" style="--letters:${Math.max(8, r.title.length)}">${esc(r.title)}</h1>
              <div class="copy-info"><span>${marketIcon(r.asset, 17)} ${cut}</span> <i></i> ${soundStyle(r)} <i></i> ${songButton(r) || '120 BPM'}</div>
            </div>
            ${transport()}
            ${story ? saleActions(story) : `<div class="copy-start">${jamButton()}</div>`}
            <p class="copy-caption"><span data-copy-tip>${story ? 'Hit the notes to beat the price.' : 'Play a new take.'}</span>${story ? replayKeys() : ''}</p>
            ${audit ? tapProofView(audit.timings) : ''}
          </div>
        </div>
        <div data-race-result hidden></div>
        ${saleView(story, data.example, purchase, devnet)}
      </section>
      <div class="copy-bottom">
        ${inside(r, cut)}
        ${tools(story)}
      </div>
      ${evidence(data.edition, checked, data.credits, audit)}
      <footer class="copy-footer">${icon('record', 17)} Listening copy · No wallet or connection needed</footer>
    </div>
   </div>`;
}

export function raceCard(target, summary, { offer, verdict, difference }) {
  const { points, perfect, best } = summary;
  const win = difference >= 0;
  return `<div class="race-ticket ${win ? 'race-clear' : ''}">
    ${win ? celebrate(18) : ''}
    ${medal(points)}
    <div class="race-message" role="status">
      <small>${icon('target', 17)} ${perfect} perfect · ${best}× best combo</small>
      <h2>${verdict}</h2>
      <div class="race-prices">You <strong>${amount(offer)} cr</strong><i></i>${target.rival ? 'Friend' : 'Buyer'} <strong>${amount(target.goal)} cr</strong></div>
    </div>
    <div class="race-share">
      <div class="race-actions">
        ${one(target.rival ? 'race-friend' : 'challenge', 'Retry', 'retry', points ? 'outline' : 'primary')}
        ${points ? one('save-challenge', 'Save challenge PNG', 'download', 'primary') : ''}
      </div>
      ${points ? '<small>Send the original PNG. A friend can drop it here to race your unsigned take.</small>' : ''}
    </div>
  </div>`;
}
