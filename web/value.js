import { credits } from '../shared/rules.js';
import { action, esc, icon, nameFor, pad } from './ui.js';
import { attr, panel, recordBar, keyButton } from './pieces.js';
import { trace, tracePath } from './market.js';
import { storyPage } from './lineage.js';
import { verifiedEdition } from './edition.js';
import { soundData } from '../audio/score.js';
import { clip } from './coach.js';

export async function historyOf(room, r, active = () => true) {
  let next, latest, origin, firstCut;
  const sales = [],
    musicians = new Set(),
    seen = new Set();
  let wallets = 0;
  do {
    const page = await storyPage(room, r, next, active);
    if (!page || !active()) return;
    for (const row of page.rows) {
      if (seen.has(row.id)) throw Error('Repeated receipt in this record.');
      seen.add(row.id);
      const { kind, record } = row;
      latest ??= record;
      if (kind === 'sendToken') wallets++;
      if (kind === 'buy') sales.push({ price: record.sale.price, id: row.id, time: row.time });
      if (kind === 'press' || kind === 'press_archive') origin = row;
      if ((kind === 'cut' || kind === 'buy') && record.lead.points) firstCut = record;
      for (const voice of [record.lead, record.backing])
        if (voice.points) musicians.add(voice.player);
    }
    next = page.next;
  } while (next);
  const partial = !!r.story?.partial || (!r.story && r.proof.latest !== r.proof.press);
  if (!origin || (!partial && sales.length !== r.trades))
    throw Error('Sale history does not match the record.');
  sales.reverse();
  const change =
    !partial && sales.length > 1
      ? ((sales.at(-1).price - sales[0].price) * 100) / sales[0].price
      : null;
  return { origin, latest, firstCut, sales, change, wallets, partial, musicians: [...musicians] };
}

const money = (n) => credits(n) + ' cr';
export function valuePanel(room, r, data, back) {
  const { origin, sales, change, wallets, partial, musicians, firstCut, latest } = data;
  const points = trace(
    sales.map((x) => x.price),
    { width: 420, height: 82, margin: 10 },
  );
  const diff =
    change === null
      ? ''
      : `<span class="delta">${change > 0 ? '+' : ''}${change.toFixed(2)}% since first sale</span>`;
  const chart =
    sales.length < 2
      ? ''
      : `<svg aria-hidden="true" viewBox="0 0 420 82"><path fill="none" d="${tracePath(points)}" stroke="currentColor" stroke-width="3"/>${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="currentColor"/>`).join('')}</svg>`;
  const name = (actor) => esc(nameFor(room.state, actor, room.actor));
  return panel(
    'Price history',
    `${recordBar(room, r, { cmd: null, copy: 'Original pressing · BTA–' + pad(r.serial) + ' · 1 of 1' })}
 <div class="life-mint">Mint ${keyButton(r.mint, 'mint', 5)}</div>
 ${partial ? '<p class="hint">Partial history. Only linked sales and players appear here.</p>' : ''}
 <section class="sale-curve" aria-label="Recorded sales in order">
 <div>${sales.length ? '<b>' + money(sales.at(-1).price) + '</b> last sale' : 'No recorded sales'} ${diff}</div>
 ${chart}
 <ol>${sales.map(({ price, id, time }, i) => `<li>${action('receipt', `<span>Sale ${i + 1}</span><time>${new Date(time).toISOString().slice(0, 16).replace('T', ' ')} UTC</time><b>${money(price)}</b>${icon('right', 14)}`, 'session-row', attr('receipt', id))}</li>`).join('')}</ol>
 <p class="hint">${wallets} wallet transfer${wallets === 1 ? '' : 's'} · Completed sales in test credits only. Asking prices and gifts are excluded.</p></section>
 <section class="musicians"><h3>Side B · ${musicians.length} musician${musicians.length === 1 ? '' : 's'}</h3>
 <p>${musicians.map(name).join(' · ') || 'No performances kept yet.'}</p>
 <p class="hint">Pressed by ${name(origin.actor)} · ${new Date(origin.time).toISOString().slice(0, 10)}</p>
 ${latest.lead.points ? action('edition-ab', icon('play', 16) + 'Compare original → now', 'life-play', 'aria-pressed="false"') : ''}
 ${firstCut && firstCut.proof.latest !== latest.proof.latest && JSON.stringify(soundData(firstCut, 'b')) !== JSON.stringify(soundData(latest, 'b')) ? action('edition-ab', 'Compare earliest Side B → now', 'life-link', 'data-cut aria-pressed="false"') : ''}
 </section>`,
    { back, classes: 'living value-panel', art: r.artwork },
  );
}

// Compare the same four beats at the first musical difference. Each part
// is loaded from its own verified edition, never from the turnover feed.
export class HistoryPlayer {
  constructor({ deck, room, sheet, listener }) {
    Object.assign(this, { deck, room, sheet, listener });
  }
  async show(serial) {
    const { sheet, room } = this;
    const record = room.record(serial);
    await sheet.read('Price history', async () => {
      const tick = sheet.tick;
      const data = await historyOf(room, record, () => sheet.tick === tick);
      return (back) => {
        this.data = data;
        return valuePanel(room, record, data, back);
      };
    });
  }
  stop() {
    this.ticket = (this.ticket ?? 0) + 1;
    clearTimeout(this.mid);
    clearTimeout(this.end);
    for (const src of this.sources ?? []) src.stop(0.015);
    this.sources = [];
    if (this.button) {
      this.button.innerHTML = this.original;
      this.button.setAttribute('aria-pressed', 'false');
      this.button = null;
    }
  }
  async compare(button) {
    const again = this.button === button;
    this.stop();
    if (again) return;
    const ticket = this.ticket;
    const { deck, data, room } = this;
    if (!deck.volume) throw Error('Turn on sound to compare recordings.');
    deck.ensure();
    this.listener.close();
    this.button = button;
    this.original = button.innerHTML;
    button.setAttribute('aria-pressed', 'true');
    button.textContent = 'Checking both takes…';
    try {
      const first = button.hasAttribute('data-cut') ? data.firstCut : data.origin.record;
      const pair = await Promise.all(
        [first, data.latest].map(async (r) =>
          soundData((await verifiedEdition(room, r)).checked.r, 'b'),
        ),
      );
      const beat = pair[0].lanes.findIndex((_, i) =>
        ['lead', 'backing'].some((v) => (pair[0][v]?.[i] || 0) !== (pair[1][v]?.[i] || 0)),
      );
      const start = Math.max(0, Math.min(28, beat - 1));
      const parts = await Promise.all(pair.map((score) => deck.cache.get(score)));
      if (ticket !== this.ticket || !button.isConnected) return;
      const at = deck.clock + 0.04;
      for (const [i, part] of parts.entries())
        this.sources.push(deck.part(clip(part, start), { at: at + 2 * i, fade: 0.012 }));
      const segment = ' · Beats ' + (start + 1) + '–' + (start + 4);
      button.textContent = (first === data.firstCut ? 'First Side B' : 'Original') + segment;
      this.mid = setTimeout(() => (button.textContent = 'Now' + segment), 2040);
      this.end = setTimeout(() => this.stop(), 4040);
    } catch (err) {
      if (ticket !== this.ticket) return;
      this.stop();
      throw err;
    }
  }
}
