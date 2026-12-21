import { BEAT, KEYS, credits, price, review } from '../shared/rules.js';
import { turnTimings } from '../shared/metrics.js';
import { tokenAddress } from '../shared/consent.js';
import {
  esc,
  icon,
  money,
  nameFor,
  ownerOf,
  pad,
  excerpt,
  isActive,
  action,
  marketIcon,
  magicIcon,
  sleeve,
} from './ui.js';
import {
  attr,
  dataID,
  panel,
  one,
  full,
  line,
  pair,
  menu,
  receiptLink,
  keyButton,
  rowButtons,
  recordBar,
  saveBlob,
} from './pieces.js';
import { actionName, publicCluster, sol } from './guest.js';
import { checkReceipt } from './check-receipt.js';
import { marketMap, gradeStrip, followNote, colorKey, FORMS } from './market.js';

function artist(room, id) {
  return esc(nameFor(room.state, id, room.actor));
}
function takeBlock(room, r, take, title) {
  const summary = review(take.notes);
  return `<div class="take-block">
    <div class="row-between"><b>${title} · ${artist(room, take.player)}</b><span>${take.points}/64</span></div>
    ${gradeStrip(take.notes, r.lanes)}
    <small>${summary.perfect} perfect · ${summary.good} good · ${summary.missed} missed</small>
  </div>`;
}
function fold(label, content, open = false) {
  return `<details class="fold" ${open ? 'open' : ''}><summary>${label}${icon('down', 17)}</summary><div class="fold-content">${content}</div></details>`;
}

export function infoPanel(room, r, back) {
  const heldBy = ownerOf(r);
  const info = [
    line('Pressed by', artist(room, r.artist)),
    line('Owner', artist(room, heldBy)),
    line('Sales', String(r.trades)),
    ...(r.trades ? [line('Last sale', money(r.sale.price))] : []),
    line('Supply', '1 · No mint authority'),
    line('Token', keyButton(r.mint, 'token mint')),
    line('Record account', keyButton(r.address, 'record account')),
    line(
      r.external ? 'Wallet token account' : 'Escrow',
      keyButton(r.external ? tokenAddress(heldBy, r.mint) : r.custody, 'token account'),
    ),
  ];
  const receipts = [
    { id: r.proof.latest, name: 'Latest receipt' },
    { id: r.proof.lead, name: 'Lead performance' },
    { id: r.proof.backing, name: 'Backing performance' },
    { id: r.proof.sale, name: 'Sale receipt' },
    { id: r.proof.assist, name: 'Assist receipt' },
    { id: r.proof.press, name: 'Pressing receipt' },
  ].filter((row, i, all) => row.id && all.findLastIndex((a) => a.id === row.id) === i);
  const b = r.lead.points > 0,
    assist = r.assist.points > 0;
  return panel(
    'Record details',
    `${recordBar(room, r)}
    <h3>How the market wrote Side A</h3>
    ${marketMap(r)}
    <p class="hint">Drag the chart to hear each price. In each group of eight, lower prices go left and higher prices go right. Each key gets two notes.</p>
    ${
      b || assist
        ? `<h3>${b ? 'Side B' + (r.backing.points ? ' · Duet' : '') : 'Passed performance'}</h3>
       ${b ? takeBlock(room, r, r.lead, 'Lead') : ''}
       ${r.backing.points ? takeBlock(room, r, r.backing, 'Backing') : ''}
       ${assist ? takeBlock(room, r, r.assist, 'Open assist') : ''}
       <div class="btn-row">${one('listen', 'Side A', 'play', 'outline', dataID(r) + attr('side', 'a'))}
       ${b ? one('listen', 'Side B', 'play', 'outline', dataID(r) + attr('side', 'b')) : ''}
       ${assist ? one('listen', 'Assist', 'play', 'outline', dataID(r) + attr('side', 'assist')) : ''}</div>`
        : `<p class="hint">Side B is blank. A recorded performance adds a second melody with the player’s timing.</p>`
    }
    ${full('record-story', 'Record story', 'time', 'outline', dataID(r))}
    ${fold('Ownership & token', pair(info, 'plain'))}
    <h3>Local transaction proof</h3>
    ${menu(...receipts.map((row) => receiptLink(row.id, row.name, 'Check signatures and replay the program.')))}
    ${rowButtons(one('export', 'Download', 'download', 'outline', dataID(r)), one('share', 'Share', 'share', 'outline', dataID(r)))}
    <p class="hint">Prices from MagicBlock’s Pyth Lazer feeds on Solana devnet. Ownership and trades run on local Solana.</p>`,
    { back, width: 'large', art: r.artwork, classes: 'proof-panel' },
  );
}

function receiptReport(p, result) {
  return `<div class="replay-result">
    <div class="verified">${icon('secure', 21)} Local replay matched</div>
    ${pair(
      [
        line('Signed transactions', String(result.signaturesChecked)),
        line('Transactions replayed', String(result.transactionsReplayed)),
        result.strikes == null ? '' : line('Signed inputs', result.strikes + ' / 32'),
        result.points == null ? '' : line('Final score', result.points + ' / 64'),
        result.payment == null ? '' : line('Paid', money(result.payment)),
        result.assistance == null ? '' : line('Helper share', money(result.assistance)),
        line('Compute units', Number(result.computeUnits).toLocaleString('en-US')),
        result.clockCorrections
          ? line('Clock boundaries matched', String(result.clockCorrections))
          : '',
      ],
      'plain',
    )}
    <p class="hint">The store ran the signed actions in a fresh MagicSVM instance and matched the resulting account bytes against the receipt. The store supplies the starting state.</p>
  </div>`;
}

function txTime(tx) {
  if (tx.cluster === 'local')
    return Number.isFinite(tx.runtimeMs) ? tx.runtimeMs.toFixed(3) + ' ms in VM' : '—';
  if (Number.isFinite(tx.rpcMs)) return tx.rpcMs.toFixed(2) + ' ms via RPC';
  return '—';
}
function txRow(title, tx) {
  if (!tx) return '';
  const detail = tx.target
    ? `${tx.cluster === 'local' ? 'MagicSVM' : tx.target === 'ephemeral' ? 'MagicBlock ER' : 'Base layer'} · ${Number(tx.units).toLocaleString('en-US')} CU · ${txTime(tx)}`
    : `Slot ${tx.slot} · ${tx.version === 'legacy' ? 'Legacy' : 'Version ' + tx.version} · Validator signed`;
  return `<div class="tx-row"><div><b>${title}</b><small>${detail}</small></div>
      ${keyButton(tx.signature, 'transaction signature', 4)}</div>`;
}

function tapReport(p, signed) {
  const times = turnTimings(p.cluster, p.taps, signed);
  if (!times) return '';
  const { count, median, p95, worst, vm, confirmedWithinBeat } = times;
  const ms = (n) => n.toFixed(vm ? 3 : 2) + ' ms';
  const detail = vm
    ? 'Local MagicSVM execution only. Signing and network time are separate.'
    : `From operator signing to rollup confirmation. ${confirmedWithinBeat} of ${count} took less than one ${BEAT} ms beat.`;
  return `<section class="receipt-timing">
    <h3>${count} signed ${count === 1 ? 'tap' : 'taps'} · ${vm ? 'MagicSVM' : 'MagicBlock ER'}</h3>
    ${pair([line('Median', ms(median)), line('95th percentile', ms(p95)), line('Slowest', ms(worst))], 'plain')}
    <p class="hint">${detail}</p>
  </section>`;
}

export function receiptPanel(room, envelope, checks, result, back) {
  const { signature: id, payload: p } = envelope;
  const attrId = attr('receipt', id);
  const r = room.record(p.serial);
  const tx = p.transaction;
  const rows = [
    txRow('Delegate market', p.marketDelegation),
    txRow('Mint & escrow', p.preparation),
    txRow('Delegate record', p.recordDelegation),
    txRow('Start', p.start),
    ...(p.taps ?? []).map((note, i) => txRow('Input ' + pad(i + 1, 2), note)),
    txRow('Release', p.release),
    txRow('Base release', p.release?.observedBase),
    txRow(esc(actionName(p.action)), tx),
    txRow('Commit', p.settlement),
    txRow('Base commit', p.settlement?.observedBase),
  ].filter(Boolean);
  const checksCopy = `${checks.signatures} signatures matched in your browser. Includes the store seal${checks.notes ? ` and ${checks.notes} signed input${checks.notes === 1 ? '' : 's'}` : ''}.${checks.baseCommits ? ' The base transaction carries the validator’s signature.' : ''}`;
  const stats = [
    line('Action', esc(actionName(p.action))),
    r ? line('Record', esc(r.title) + ' · ' + pad(p.serial)) : '',
    line('Signed by', artist(room, p.actor)),
    line('Time', excerpt(p.time)),
    line('Engine', esc(publicCluster(room.state))),
    line('Transaction', keyButton(tx.signature, 'transaction signature')),
    line('Operator', keyButton(p.operator, 'operator address')),
  ];
  return panel(
    'Signed receipt',
    `
    <div class="signature-result"><span>${icon('secure', 28)}</span>
      <div><b>Signatures verified</b><small>${checksCopy}${checks.sale ? ' The price and each balance change also match.' : ''}</small></div>
    </div>
    ${tapReport(p, checks.notes)}
    ${pair(stats)}
    ${
      checks.sale
        ? pair([
            line('Buyer paid', money(checks.sale.quote.total)),
            line('Seller received', money(checks.sale.quote.seller)),
            line('Helper received', money(checks.sale.quote.helper)),
          ])
        : ''
    }
    ${result ? receiptReport(p, result) : full('replay', 'Replay on Solana locally', 'retry', 'primary', attrId)}
    ${full('save-receipt', 'Download signed JSON', 'download', 'outline', attrId)}
    ${fold(`Transaction trail (${rows.length})`, rows.join(''))}
    ${p.assistReceipt ? menu(receiptLink(p.assistReceipt, 'Earlier assist', 'Inspect the other player’s performance.')) : ''}
    <p class="hint">This is a signed local receipt. To verify it independently, download the JSON and run the offline checker with the operator’s public key. It establishes no public chain confirmation.</p>
    `,
    { back, width: 'large', classes: 'receipt-panel' },
  );
}

export function networkPanel(room, back) {
  const { state } = room;
  const rpc = state.cluster === 'local-rpc';
  const detail = rpc
    ? 'Two local validators are running. Surfpool keeps the base accounts. MagicBlock’s Ephemeral Validator runs the game.'
    : 'You’re playing the Solana program locally in MagicSVM. The sample duet uses separate Solana and MagicBlock validators.';
  const sample = state.history[0]?.id ?? state.records[0]?.proof.press;
  const stats = [
    line('Network', 'Local · ' + esc(publicCluster(state))),
    line('Solana program', keyButton(state.program, 'Solana program')),
    line('Program SHA-256', keyButton(state.binary, 'program SHA-256')),
    line('Operator', keyButton(state.operator, 'operator address')),
    line('Validator', keyButton(state.validator, 'validator identity')),
    line('Credit ledger', keyButton(state.market, 'credit ledger')),
    line('Escrow vault', keyButton(state.vault, 'escrow vault')),
    line('Test SOL backing', sol(state.deposits * 100)),
    line('Trades', String(state.trades)),
    line('Records', String(state.records.length)),
  ];
  return panel(
    'Solana & MagicBlock',
    `
    <div class="engine-flow">
      <section><span>${icon('waveform', 24)}</span><div><h3>Prices write the song</h3><p>Each record turns 32 market prices into 32 notes. Their order tells you which key to hit.</p></div></section>
      <section><span>${magicIcon(28)}</span><div><h3>MagicBlock runs the round</h3><p>The game checks each signed tap as you play. A well-timed hit lowers your price right away.</p></div></section>
      <section><span>${marketIcon(2, 24)}</span><div><h3>Solana tracks the only copy</h3><p>When you buy, the program pays the seller and any helper. Your performance stays on Side B.</p></div></section>
    </div>
    <section class="engine-status">
      <h3><span>${icon('secure', 17)} Local demo</span><small>Test credits only</small></h3>
      <p>${detail}</p>
    </section>
    <a class="btn outline wide" href="/devnet.html" target="_blank" rel="noopener noreferrer">${magicIcon(20)} Replay the public devnet sale ↗</a>
    ${menu(receiptLink(sample, 'Inspect a local receipt', 'Check signatures and replay the action.'))}
    ${fold('Program, accounts & balances', pair(stats, 'plain'))}
    ${fold(
      'How two validators work together',
      `<p>In two-validator mode the store delegates the credit ledger and each record to MagicBlock. Every input has a guest signature. The Solana program grades it on the rollup and updates your personal price.</p>
      <p>A purchase settles the sale and helper share together. The store commits those accounts to the base layer. Withdrawals release them for native SOL or SPL transfers.</p>`,
    )}
    ${fold(
      'Limits of the demo',
      `<p>The store pays fees, supplies a clock and hosts this local ledger. Input timestamps include an estimate of network latency. They cannot prove a human played.</p>
      <p>${rpc ? 'This mode uses archived price quotes.' : 'The store reads price feed accounts on MagicBlock devnet. Archives use previously captured values with program-pinned hashes.'} This shop uses local test credits. The devnet replay covers one separate public test sale.</p>`,
    )}
    ${fold('Latest local transactions', txRow('Latest action', state.latest) + txRow('Last commit', state.checkpoint) + txRow('Price sample', state.feed.lastFrame))}
    ${full('history', 'View activity', 'receipt', 'outline')}`,
    { back, width: 'large', classes: 'engine-guide' },
  );
}

// Use one record's actual ask, assist and minimum so the example remains
// true when another guest relists or passes it on.
export function tutorialQuote(r, score) {
  const quote = price(r.ask, r.minimum, r.assist.points, score);
  return `<div class="row-between">
     <span>${score} / 64 pts</span>
     <span>${score ? `<del>${credits(quote.publicPrice)} cr</del>` : ''} <b>${money(quote.total)}</b></span>
   </div>`;
}
export function tutorialPanel(room, r, back) {
  const example = r?.ask
    ? r
    : (room.state.records.find((v) => v.ask) ?? {
        title: 'Sample record',
        ask: 12800,
        minimum: 6400,
        assist: { points: 0 },
      });
  const exampleID = example.serial ? dataID(example) : '';
  const preview = r ?? room.state.records[0];
  const step = (i, title, body) =>
    `<section class="help-step"><span class="step-marker">${i}</span><div><h3>${title}</h3><p>${body}</p></div></section>`;
  const canPlay =
    r && !isActive(r, room.now()) && !r.external && (ownerOf(r) === room.actor ? !r.ask : !!r.ask);
  return panel(
    'How to play',
    `
    ${step(1, 'Find the beat', '32 market prices make a 16-second song. Tap the matching key when a shape reaches the line. Try the keys here.')}
    <div class="help-keys" role="group" aria-label="Try the four notes">${KEYS.map((key, i) => action('demo-key', colorKey(i), 'demo-key', `${dataID(preview)} data-lane="${i}" aria-keyshortcuts="${key}" aria-label="Play ${key}, ${FORMS[i]}"`)).join('')}</div>
    ${step(2, 'Play the price down', 'Perfect earns 2 points. Good earns 1. Move the slider to see how your score changes the price.')}
    <div class="price-lab" ${exampleID}>
      <label class="row-between" for="price-lab">${example.serial ? sleeve(example, room.state.operator, { small: true }) : ''}<b>${esc(example.title)}</b><span>Try a score</span></label>
      <input id="price-lab" type="range" min="0" max="64" value="32" aria-label="Example score">
      <output for="price-lab">${tutorialQuote(example, 32)}</output>
    </div>
    ${step(3, 'Buy, pass or leave', 'Buy to keep your melody on Side B, pass a discount to the next player, or walk away for free.')}
    ${canPlay ? full('start', ownerOf(r) === room.actor ? 'Record Side B' : 'Play for less', 'play', 'primary', dataID(r)) : full('close', 'Got it', 'check')}
    ${full('example', 'Hear a two-player sale', 'headphones', 'outline')}
    ${fold('How an assist works', `<p>Only the strongest pass stays. A better pass replaces the previous helper, including their chance to earn a share. The shop calculates the shared discount from the original ask and minimum each time. If a different guest buys, your notes can join theirs as a duet. You get 10% of the extra savings caused by your assist, rounded down to hundredths.</p><p>Example with a 128 cr ask and 64 cr minimum. You pass 40 points to bring the ask to 108 cr. A buyer plays 32 points and pays 86 cr. You receive 1 cr and the seller gets 85 cr.</p>`)}
    ${fold('Using the turntable', `<p>Tap the cover or the blue play key to listen. Drag the record left or right to seek. Swipe the sleeve to browse. The two black keys skip tracks.</p><p>Slide the silver fader to adjust the volume or tap the round knob to mute. Choose Prices in the player to see how each price became a note.</p>`)}
    ${fold('Timing & availability', `<p>Hit within 90 ms for Perfect or 180 ms for Good. The record stays reserved for 40 seconds after the song. With no input, it returns to the store 6 seconds after you start.</p><p>Each guest starts with free test credits. You can also press your own track, save it and sell it locally.</p>`)}
    ${full('proof', 'Solana & MagicBlock', 'info', 'outline')}`,
    { back, width: 'large', classes: 'tutorial' },
  );
}

export class Inspector {
  constructor({ room, sheet, demoNote }) {
    this.room = room;
    this.sheet = sheet;
    this.demoNote = demoNote;
    this.recent = new Map();
    this.checks = new Map();
    sheet.el.addEventListener('keydown', (e) => {
      if (e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || sheet.locked) return;
      const i = KEYS.indexOf(e.key.toUpperCase());
      if (i < 0) return;
      const key = sheet.$(`.demo-key[data-lane="${i}"]`);
      if (key) {
        e.preventDefault();
        key.click();
      }
    });
  }
  field(el) {
    const { room } = this;
    if (el.id === 'sample') {
      const serial = Number(el.closest('[data-serial]').dataset.serial);
      const r = room.record(serial);
      followNote(this.sheet.el, r, el.valueAsNumber);
      this.demoNote?.(r, el.valueAsNumber);
    }
    if (el.id === 'price-lab') {
      const box = el.closest('.price-lab');
      const rec = room.record(Number(box.dataset.serial));
      const active = rec?.ask ? rec : { ask: 12800, minimum: 6400, assist: { points: 0 } };
      box.querySelector('output').innerHTML = tutorialQuote(active, el.valueAsNumber);
    }
  }
  async inspect(id) {
    if (this.recent.has(id)) return this.recent.get(id);
    const env = await this.room.receipt(id);
    const checks = await checkReceipt(env, this.room.state, id);
    const found = { env, checks, result: null };
    this.recent.set(id, found);
    if (this.recent.size > 12) this.recent.delete(this.recent.keys().next().value);
    return found;
  }
  async click(cmd, el, serial) {
    const { room, sheet } = this;
    const id = el.dataset.receipt;
    const push = { push: true };
    switch (cmd) {
      case 'demo-key': {
        const r = room.record(serial),
          lane = Number(el.dataset.lane);
        if (!r || !KEYS[lane]) return;
        this.demoNote?.(r, 0, lane);
        el.classList.add('played');
        clearTimeout(el.releaseKey);
        el.releaseKey = setTimeout(() => el.classList.remove('played'), 140);
        return;
      }
      case 'how':
        return sheet.show((back) => tutorialPanel(room, room.record(serial), back), push);
      case 'proof':
        return sheet.show((back) => networkPanel(room, back), push);
      case 'info':
        return sheet.show((back) => infoPanel(room, room.record(serial), back), push);
      case 'receipt':
        return sheet.read('Signed receipt', async () => {
          const check = await this.inspect(id);
          return (back) => receiptPanel(room, check.env, check.checks, check.result, back);
        });
      case 'replay': {
        const token = sheet.tick;
        el.disabled = true;
        el.textContent = 'Replaying signed transactions…';
        el.setAttribute('aria-busy', 'true');
        try {
          const check = await this.inspect(id);
          const result = await room.replay(id);
          const tx = check.env.payload.transaction;
          if (
            result.receipt !== id ||
            result.operator !== room.state.operator ||
            result.signature !== tx.signature ||
            result.program !== room.state.program ||
            result.signaturesChecked !== check.checks.transactions
          )
            throw Error('The local verifier returned a different receipt.');
          check.result = result;
          if (sheet.tick === token)
            sheet.show((back) => receiptPanel(room, check.env, check.checks, result, back));
        } catch (e) {
          if (sheet.tick === token) {
            el.innerHTML = icon('retry', 19) + 'Replay locally';
            el.disabled = false;
            el.removeAttribute('aria-busy');
            throw e;
          }
        }
        return;
      }
      case 'save-receipt': {
        const { env } = await this.inspect(id);
        const number = env.payload.serial ? pad(env.payload.serial) : 'wallet';
        const name = `bta-${number}-${env.payload.action}-${id.slice(0, 8)}.json`;
        saveBlob(new Blob([JSON.stringify(env, null, 2)], { type: 'application/json' }), name);
        return;
      }
    }
  }
}
