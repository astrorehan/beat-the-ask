import { soundData } from '../audio/score.js';
import { price, credits } from '../shared/rules.js';
import { action, nameFor, esc, excerpt, icon, ownerOf, pad, quote } from './ui.js';
import { full, attr, dataID, keyButton, panel, recordBar } from './pieces.js';
import { partName } from './duet.js';
import { saleEdition, verifiedEdition } from './edition.js';
import { contributions, dismissContribution } from './contributions.js';
import { openAlbum } from './album.js';
import { storyPage } from './lineage.js';

export function stageName(room, actor) {
  return esc(nameFor(room.state, actor, room.actor));
}
const amount = (n) => credits(n) + ' cr';

function describe(room, row) {
  const { kind, actor, record: r, before, recipient, changed } = row;
  const who = (actor) => stageName(room, actor);
  const person = who(actor);
  const side = r.backing.points ? 'duet' : r.lead.points ? 'solo' : 'Side A';
  const voice = (part, backing) =>
    who(part.player) + ' · ' + partName(r, backing) + ' ' + part.points + '/64';
  const players = () =>
    [voice(r.lead, false), r.backing.points && voice(r.backing, true)].filter(Boolean).join('<br>');
  switch (kind) {
    case 'buy': {
      const sale = r.sale;
      const extra = price(sale.original, sale.minimum, sale.assistance, sale.score).extra;
      const saved =
        sale.helper && extra
          ? '<br>' +
            who(sale.helper) +
            ' saved the buyer ' +
            amount(extra) +
            (sale.reward ? ' · ' + amount(sale.reward) + ' earned' : '')
          : '';
      const music = changed
        ? players()
        : r.lead.points
          ? 'Same ' + side + ' on Side B'
          : 'Side A unchanged';
      return [
        'bag',
        person + ' bought it for ' + amount(sale.price),
        who(sale.seller) +
          ' → ' +
          person +
          ' · Asked ' +
          amount(sale.original) +
          saved +
          '<br>' +
          music,
        r.backing.points ? 'Hear duet' : 'Hear record',
      ];
    }
    case 'pass':
      return [
        'waveform',
        person + ' passed a discount',
        voice(r.assist, true) +
          '<br>Public price ' +
          amount(quote(before).publicPrice) +
          ' → ' +
          amount(quote(r).publicPrice),
        'Hear pass',
      ];
    case 'cut':
      return ['headphones', person + ' recorded Side B', players(), 'Hear take'];
    case 'gift':
      return [
        'gift',
        person + ' gave the record away',
        person + ' → ' + who(recipient) + ' · Same recording',
      ];
    case 'withdrawToken':
      return ['bank', person + ' withdrew the token', 'Escrow → wallet · Same recording'];
    case 'sendToken':
      return [
        'swap',
        person + ' sent the token',
        person + ' → ' + who(recipient) + ' · Wallet to wallet',
      ];
    case 'depositToken':
      return ['bank', person + ' returned the token', 'Wallet → escrow · Same recording'];
    case 'list':
      return [
        'tag',
        person + (r.ask ? ' listed it for ' + amount(r.ask) : ' took it off sale'),
        r.ask ? 'Lowest price ' + amount(r.minimum) : 'The recording stays with the owner',
      ];
    case 'press':
    case 'press_archive':
      return [
        'record',
        person + ' pressed Side A',
        (kind === 'press' ? 'Live' : 'Archived') +
          ' prices · 32 beats' +
          (r.ask ? ' · Asked ' + amount(r.ask) : ''),
        'Hear Side A',
      ];
    default:
      return ['record', 'Previous record state', 'Recorded before the full history was available.'];
  }
}

function storyItem(room, row) {
  const [symbol, title, copy, listen] = describe(room, row);
  return `<li class="life-entry" data-kind="${esc(row.kind)}">
    <span class="life-icon">${icon(symbol, 19)}</span>
    <div><time datetime="${new Date(row.time).toISOString()}">${excerpt(row.time)}</time>
      <h3>${title}</h3><p>${copy}</p>
      <div class="life-actions">${listen ? action('hear-step', icon('play', 14) + listen, 'life-play', attr('step', row.id)) : ''}
      ${action('receipt', icon('secure', 15) + 'Receipt', 'life-link', attr('receipt', row.id) + ' aria-label="Check receipt · ' + esc(title) + '"')}</div>
    </div></li>`;
}

function view(room, r, data, back) {
  const moves = r.story?.moves ?? 0,
    wallets = r.story?.wallets ?? 0;
  const n = (count, label) => '<b>' + count + '</b> ' + label + (count === 1 ? '' : 's');
  return panel(
    'Record story',
    `
    ${recordBar(room, r, { cmd: null, copy: 'Held by ' + stageName(room, ownerOf(r)) + (r.external ? ' · Wallet' : ' · In escrow') })}
    <div class="life-summary"><span>${n(r.trades, 'sale')}</span><span>${n(moves, 'owner change')}</span><span>${n(wallets, 'wallet transfer')}</span></div>
    ${r.story?.partial ? '<p class="hint">Earlier activity is incomplete. Change and transfer counts only include linked receipts.</p>' : ''}
    <div class="life-mint"><span>Mint</span>${keyButton(r.mint, 'mint', 5)}
    ${action('record-story', icon('retry', 15) + 'Refresh', 'life-link', dataID(r) + ' data-reload')}</div>
    ${r.session ? full('session-board', 'Session offers', 'pulse', 'outline', dataID(r)) : ''}
    ${full('price-history', 'Price history & contributors', 'pulse', 'outline', dataID(r))}
    <ol class="life-list">${data.rows.map((row) => storyItem(room, row)).join('')}</ol>
    ${data.next ? full('earlier-steps', 'Earlier receipts', 'down', 'outline', dataID(r)) : ''}
    <p class="hint">Each step was checked against signed receipts in this shop. Guest labels show the ends of public keys. All prices use test credits.</p>
  `,
    {
      back,
      art: r.artwork,
      classes: 'living',
      eyebrow:
        'BTA–' +
        pad(r.serial) +
        ' / ' +
        (room.state.cluster === 'local' ? 'MagicSVM · Local' : 'MagicBlock ER · Local'),
    },
  );
}

export class LivingRecord {
  constructor(options) {
    Object.assign(this, options);
  }
  async show(serial, earlier = false, refresh = false) {
    const { room, sheet } = this;
    const r = earlier ? this.page?.record : room.record(serial);
    if (!r || serial !== r.serial) throw Error('This record has changed. Open the story again.');
    const cursor = earlier ? this.page?.next : undefined;
    const request = ++this.generation;
    const loading = sheet.show(
      (back) =>
        panel(
          'Record story',
          '<div class="busy-panel" role="status"><span class="loader"></span><span>Checking receipts…</span></div>',
          { back },
        ),
      { push: !refresh },
    );
    const active = () => request === this.generation && loading === sheet.tick;
    try {
      const data = await storyPage(room, r, cursor, active);
      if (!data || !active()) return;
      sheet.show((back) => {
        this.page = { ...data, record: r };
        return view(room, r, data, back);
      });
    } catch (error) {
      if (active())
        sheet.show((back) =>
          panel(
            'Record story',
            `<p>${esc(error.message)}</p>${full('record-story', 'Try again', 'retry', 'outline', dataID(r) + ' data-reload')}`,
            { back },
          ),
        );
    }
  }
  generation = 0;
  async hear(button) {
    const { room, sheet, listener, deck, mute } = this;
    const guest = room.actor;
    const sale = button.dataset.sale;
    const row = !sale && this.page?.rows.find((row) => row.id === button.dataset.step);
    const event = sale && contributions(room).find((entry) => entry.id === sale);
    if (!event && !row) throw Error('Open this record’s story for the latest receipts.');
    const token = ++this.generation;
    const tick = sheet.tick;
    button.setAttribute('aria-busy', 'true');
    button.disabled = true;
    try {
      deck.ensure();
      const { record, story } = event ? await saleEdition(room, event) : await this.atStep(row);
      if (token !== this.generation || tick !== sheet.tick || guest !== room.actor || this.busy())
        return;
      const pass = row?.kind === 'pass';
      listener.close();
      const who = (actor) => stageName(room, actor);
      openAlbum({
        deck,
        record,
        operator: room.state.operator,
        story: pass ? null : story,
        score: pass ? soundData(record, 'assist') : soundData(record, 'b'),
        spotlight: true,
        mute,
        roles: {
          backing: who((pass ? record.assist : record.backing).player),
          lead: who(record.lead.player),
        },
      });
      if (event) {
        dismissContribution(room, event.id);
        document.querySelectorAll('.assist-message').forEach((el) => {
          if (el.querySelector('[data-sale]')?.dataset.sale === event.id) el.remove();
        });
      }
    } finally {
      button.removeAttribute('aria-busy');
      button.disabled = false;
    }
  }
  async atStep({ record }) {
    const { checked } = await verifiedEdition(this.room, record);
    return { record: checked.r, story: checked.story };
  }
}
