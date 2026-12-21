import { decodeRecord } from '../shared/accounts.js';
import { from64 } from '../shared/consent.js';
import { soundData } from '../audio/score.js';
import { Room } from './room.js';
import { Game } from './game.js';
import { Deck } from '../audio/playback.js';
import { Dialogs } from './dialogs.js';
import { getSettings, saveSettings } from './guest.js';
import {
  wordmark,
  esc,
  clip,
  marketIcon,
  magicIcon,
  isActive,
  icon,
  sleeve,
  skin,
  quote,
  action,
} from './ui.js';
import { BEAT, credits } from '../shared/rules.js';
import { turnTimings } from '../shared/metrics.js';
import { checkReceipt } from './check-receipt.js';
import { toggleScreen } from './fullscreen.js';

const $ = (selector) => document.querySelector(selector);
const room = new Room(true),
  prefs = getSettings(),
  deck = new Deck(prefs),
  sheet = new Dialogs();
const slot = new URLSearchParams(location.search).get('guest') === '2' ? 2 : 1;
const fail = (e) => {
  if (e.code === 'Access') {
    accepted = false;
    room.code = '';
    if (game.active) game.reset();
    render();
  }
  sheet.message(e.message, true);
};
let note = '',
  ready = false,
  accepted = false,
  expiry;
const proofs = new Map();
const live = () => room.state.cluster === 'devnet';
const game = new Game({
  room,
  sheet,
  deck,
  prefs,
  fail,
  stage: $('#stage'),
  store: $('#shop'),
  listener: { close() {} },
  rerender: render,
  shop: {
    success(record, id, kind) {
      note =
        kind === 'buy'
          ? 'Purchase confirmed · ' + credits(record.sale.price) + ' cr'
          : 'Your pass is on the record.';
      render();
    },
  },
});
$('#top').innerHTML =
  `<div class="wrap masthead"><a class="brand" href="/" aria-label="Beat the Ask home">${wordmark}</a><a class="life-link" href="/">← Instant Play</a></div>`;
$('#main').className = 'concert wrap';
const back = `<a class="life-link" href="/">Instant Play</a><a class="life-link" href="/devnet.html?take=resale">Recorded devnet sale ↗</a>`;
function unavailable(err) {
  const missing = err.code === 'Missing';
  const { timings, confirmedWithinBeat, feesLamports } = __DEVNET_REPORT__;
  $('#main').innerHTML = `<section class="venue standby">
 <small>${magicIcon(24)} MagicBlock Asia · Solana devnet</small>
 <h1>${timings.count} signed taps</h1>
 <p>Two scripted guests played Afterglow. For ${confirmedWithinBeat} of ${timings.count} taps, confirmation took less than one ${BEAT} ms beat.</p>
 <dl class="replay-stats">
   <div><dt>Median</dt><dd>${timings.median.toFixed(2)} ms</dd></div>
   <div><dt>95th percentile</dt><dd>${timings.p95.toFixed(2)} ms</dd></div>
   <div><dt>Slowest</dt><dd>${timings.worst.toFixed(2)} ms</dd></div>
 </dl>
 <p>From operator signing to rollup confirmation. This excludes the player’s connection and Solana finality. These taps cost ${feesLamports} lamports. Solana base fees are separate.</p>
 <a class="btn primary" href="/devnet.html">${icon('play', 18)} Replay the devnet sale</a>
 <div class="life-actions"><a class="life-link" href="/devnet.html#proof">Check all taps</a><a class="life-link" href="/devnet.html#slowest">Inspect the slowest tap</a></div>
 <p role="status">${missing ? 'No live room is open. You can practice without signing.' : 'Unable to connect to a verified room. Check the host and try again.'}</p>
 <a class="btn outline" href="/arcade.html#duet">Play a 16-second duet</a></section>`;
}
let listening;
function stopReplay() {
  if (!listening) return;
  const { button, source } = listening;
  listening = null;
  source?.stop(0.02);
  button.textContent = 'Hear the record';
  button.setAttribute('aria-pressed', 'false');
}
async function replay(button) {
  if (listening) return stopReplay();
  if (!deck.volume) {
    prefs.silent = false;
    prefs.volume = prefs.volume || 65;
    deck.configure();
  }
  deck.ensure();
  const token = (listening = { button });
  button.textContent = 'Preparing the song…';
  try {
    const proof = await proofs.get(button.dataset.receipt);
    if (!proof?.checked.sale) throw Error('Check the sale receipt before listening.');
    const after = decodeRecord(from64(proof.receipt.payload.snapshot.recordAfter));
    const pcm = await deck.cache.get(soundData(after, 'b'));
    if (listening !== token || !button.isConnected) return;
    token.source = deck.part(pcm, { onend: stopReplay });
    button.textContent = 'Stop playback';
    button.setAttribute('aria-pressed', 'true');
  } catch (err) {
    if (token === listening) stopReplay();
    throw err;
  }
}
const explorer = (type, id, label) =>
  live()
    ? `<a href="https://explorer.solana.com/${type}/${encodeURIComponent(id)}?cluster=devnet" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
    : `<span>${label} · local</span>`;
async function evidence(id, container) {
  try {
    if (!proofs.has(id))
      proofs.set(
        id,
        room.receipt(id).then(async (receipt) => ({
          receipt,
          checked: await checkReceipt(receipt, room.state, id),
        })),
      );
    const { receipt, checked } = await proofs.get(id);
    if (!container.isConnected) return;
    const p = receipt.payload;
    if (p.mint !== room.record(1).mint || !checked.baseCommits) throw Error();
    const base = p.settlement.observedBase.signature;
    const taps = checked.beats;
    const times = turnTimings(p.cluster, p.taps, taps.length);
    container.innerHTML = `<div class="room-proof"><b>${checked.signatures} signatures checked</b> · ${taps.length} taps</div>
 ${times ? `<p class="room-timing">MagicBlock · Median ${times.median.toFixed(2)} ms · Slowest ${times.worst.toFixed(2)} ms · ${times.confirmedWithinBeat}/${times.count} under ${BEAT} ms</p>` : ''}
 ${checked.sale ? `<p>Seller ${credits(checked.sale.quote.seller)} cr · Helper ${credits(checked.sale.quote.helper)} cr</p><button class="btn outline" data-do="replay-sale" aria-pressed="false" data-receipt="${esc(id)}">Hear the record</button>` : ''}
 <div class="life-actions">${explorer('tx', p.recordDelegation.signature, 'Delegation')}${explorer('tx', base, 'Solana commit')}<a download href="/concert/api/receipts/${encodeURIComponent(id)}">Receipt JSON ↓</a></div>
 ${taps.length ? `<details><summary>Inspect confirmed taps</summary><ol>${taps.map((b) => `<li>#${b.beat} · ${b.lane} · ${b.points}/2 · ${Number.isFinite(b.proof.rpcMs) ? b.proof.rpcMs + ' ms' : 'No RPC timing'}<code>ER · ${esc(b.proof.transaction)}</code><code>Guest · ${esc(b.proof.guestSignature)}</code></li>`).join('')}</ol></details>` : ''}`;
  } catch {
    proofs.delete(id);
    if (container.isConnected)
      container.textContent = 'Receipt check failed. Refresh before relying on this result.';
  }
}
function render() {
  if (!ready || game.active) return;
  stopReplay();
  const r = room.record(1),
    state = room.state;
  const { stage } = state;
  const held = isActive(r, room.now()),
    self = held && r.run.player === room.actor;
  clearTimeout(expiry);
  if (held) expiry = setTimeout(render, Math.max(1, r.run.until - room.now() + 1));
  const guest = slot === 1 ? 2 : 1;
  const actionText = self
    ? 'Resume'
    : held
      ? 'Watch now'
      : r.assist.points
        ? 'Finish the duet'
        : 'Play for less';
  const full = !room.player && state.players.length >= 2;
  const disabled = stage.stopped || !room.linked || (!held && (stage.turns >= stage.limit || full));
  const notice = stage.stopped
    ? 'Confirmation interrupted. Writes paused. Check your receipts.'
    : !room.linked
      ? 'Reconnecting…'
      : !held && full
        ? 'Both guest seats are taken.'
        : !held && stage.turns >= stage.limit
          ? 'No turns remaining.'
          : note;
  const primary =
    live() && !accepted && (!held || self)
      ? `<form id="access"><label>Private room code<input required type="password" autocomplete="off" maxlength="48" minlength="48" aria-label="Private room code"></label>
 <p>Starting a turn publishes guest signatures and taps on devnet. The host sponsors test SOL. Only use test credits. An approved buy or pass commits to Solana.</p>
 <button class="btn primary" type="submit">Enable public test play</button></form>`
      : action('join-stage', icon('play', 18) + actionText, 'btn primary');
  const history = state.history.filter((e) => e.serial === 1 && ['finish', 'buy'].includes(e.action));
  $('#main').innerHTML = `<section class="venue" style="${skin(r.artwork)}">
 <div class="venue-art">${sleeve(r, state.operator, { hi: true })}</div>
 <div><small>${marketIcon(2, 19)} ${magicIcon(23)} ${live() ? 'LIVE DEVNET · MAGICBLOCK ASIA' : 'REHEARSAL · LOCAL VALIDATORS'}</small>
 <h1>${esc(r.title)}</h1>
 <p>Guest ${slot} · 32 beats · 16 seconds · ${stage.turns}/${stage.limit} turns used</p>
 <h2>${r.trades ? 'Sold for' : r.assist.points ? 'Passed to' : 'Start at'} ${credits(r.trades ? r.sale.price : quote(r).publicPrice)} cr</h2>
 <p role="status">${r.trades ? 'One edition sold. The room is now read-only.' : esc(notice)}</p>
 ${!r.trades && !disabled ? primary : ''}
 <div class="life-actions"><a class="life-link" href="/live.html?guest=${guest}">Switch to Guest ${guest}</a>${explorer('address', r.mint, 'Mint')}</div>
 <p>${live() ? 'Public test ledger · Separate guest keys' : 'No public transactions. This room uses Surfpool and a local MagicBlock ER.'}</p>
 </div></section>
 <section class="room-ledger"><h2>Transaction trail</h2><p>Timings cover the operator’s RPC confirmation. Device latency and Solana finality are separate.</p>
 ${history.map((e) => `<article><h3>${e.action === 'buy' ? 'Sale · ' + credits(e.sale.price) + ' cr' : e.kind === 'pass' ? 'Passed discount' : 'Turn closed'} · ${esc(clip(e.actor, 4))}</h3><div data-check="${esc(e.id)}">Checking receipt…</div></article>`).join('')}
 <article><h3>Original pressing</h3><div data-check="${esc(r.proof.press)}">Checking receipt…</div></article>
 <div class="life-actions">${back}</div></section>`;
  for (const node of document.querySelectorAll('[data-check]')) evidence(node.dataset.check, node);
}
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id !== 'access') return;
  room.code = e.target.querySelector('input').value.trim();
  accepted = true;
  render();
});
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-do]');
  if (!el || el.disabled) return;
  const cmd = el.dataset.do;
  try {
    if (live() && !accepted && ['begin', 'new-round'].includes(cmd)) {
      game.reset();
      return;
    }
    if (cmd === 'replay-sale') return await replay(el);
    if (cmd === 'join-stage') {
      const r = room.record(1);
      game.open(1, isActive(r, room.now()) ? 'watch' : 'start');
    } else if (cmd === 'sound') {
      prefs.silent = !prefs.silent;
      saveSettings(prefs);
      deck.configure();
      game.soundChanged();
    } else if (cmd === 'fullscreen') await toggleScreen();
    else await game.click(cmd, el, 1);
  } catch (e) {
    fail(e);
  }
});
room.addEventListener('state', render);
room.addEventListener('network', render);
room.addEventListener('reconcile', () =>
  sheet.message('Confirming the signed sale. Do not resubmit.'),
);
async function launch() {
  const { mode } = await (await fetch('/api/room', { cache: 'no-store' })).json();
  if (!mode) return unavailable({ code: 'Missing' });
  await room.open(slot);
  ready = true;
  render();
}
launch().catch(unavailable);
