import { ASSETS, credits, price } from '../shared/rules.js';
import {
  songButton,
  esc,
  action,
  icon,
  clip,
  ownerOf,
  isActive,
  money,
  balanceOf,
  quote,
  pad,
  skin,
  portrait,
  vinyl,
  coin,
  sleeve,
  nameFor,
  tool,
} from './ui.js';
import {
  panel,
  pair,
  line,
  tip,
  attr,
  one,
  full,
  dataID,
  menu,
  menuItem,
  receiptLink,
  rowButtons,
  recordBar,
  shareLink,
  otherGuest,
  submit,
  listingInputs,
  keyButton,
} from './pieces.js';
import { card } from './store.js';
import { contributions, purchasedDuets, saleHistory } from './contributions.js';
import { setting } from './setting.js';
import { celebrate } from './celebrate.js';
import { practiceBase, practiceEntry } from './card-data.js';
import { practiceShare } from './practice-share.js';

export function myRecords(room) {
  const records = room.state.records.filter((r) => ownerOf(r) === room.actor).reverse();
  return records.filter((r) => !r.ask).concat(records.filter((r) => r.ask));
}

function showcaseRecord(room, r) {
  const attrs = dataID(r);
  const serial = 'BTA–' + pad(r.serial);
  const paid = r.sale.buyer === room.actor;
  const status = isActive(r, room.now())
    ? 'Playing now'
    : r.external
      ? 'In wallet'
      : r.ask
        ? 'Listed · ' + credits(quote(r).publicPrice) + ' cr'
        : paid
          ? 'Paid ' + credits(r.sale.price) + ' cr'
          : r.artist === room.actor
            ? 'Your pressing'
            : 'In collection';
  const title = esc(r.title);
  const side = r.lead.points ? 'b' : 'a';
  return `<article class="owned-record" style="${skin(r.artwork)}" data-card="${r.serial}" aria-labelledby="owned-${r.serial}">
    <button type="button" class="owned-art" data-do="manage" ${attrs} aria-label="Manage ${title}, number ${r.serial}">
      <span class="on-deck">${vinyl(r)}<span class="sleeve">${sleeve(r, room.state.operator, { small: true })}</span></span>
    </button>
    <div class="owned-details">
      <div class="owned-stamp"><span>${serial} · 1 OF 1</span><span>${status}</span></div>
      <h3 id="owned-${r.serial}">${title}</h3>
      <p>${ASSETS[r.asset]}/USD · ${listenFrom(room, r)}</p>
      <div class="pressing-credits">${creditsFor(room, r)}</div>
      ${action('price-history', icon('pulse', 16) + 'Price history · ' + r.trades + ' sale' + (r.trades === 1 ? '' : 's'), 'life-link price-history', attrs)}
      <div class="owned-tools">
        ${tool('listen', 'play', 'Play ' + r.title + ' · Side ' + side.toUpperCase(), 'card-play round', 17, attrs + attr('side', side))}
        ${one('open-edition', r.lead.points ? 'Replay' : 'Open', 'headphones', 'outline', attrs)}
        ${one('share', 'Share', 'share', 'outline', attrs)}
        ${tool('manage', 'settings', 'Manage ' + r.title, 'round', 19, attrs)}
      </div>
    </div>
  </article>`;
}

export function collectionView(room) {
  const { actor, state } = room;
  const mine = myRecords(room);
  const waiting = state.records.filter((r) => actor === r.assist.player).reverse();
  const assisted = contributions(room);
  const duets = purchasedDuets(room);
  const listed = mine.filter((r) => r.ask);
  const collected = mine.filter((r) => !r.ask);
  const covers = (records, owned) =>
    records.map((r) => (owned ? showcaseRecord(room, r) : card(r, room))).join('');
  const section = (label, records, owned = true) =>
    records.length
      ? `<section class="crate-section">
    <h2>${label} <small>${records.length}</small></h2>
    <div class="${owned ? 'vinyl-shelf' : 'crate-grid'}">${covers(records, owned)}</div>
  </section>`
      : '';
  const featured = mine[0] ?? waiting[0] ?? state.records[0];
  return `<div class="library" style="${skin(featured?.artwork ?? 0)}">
   <div class="wrap account-page">
   <div class="page-head">
    <div class="library-badge">
     ${portrait(room.guest.slot)}
     <div>
      <h1>My records</h1>
      <p><span>Guest ${room.guest.slot}</span><i></i><span>${mine.length} owned</span><i></i><span>${coin} ${money(room.player?.royalties ?? 0)} from assists</span></p>
     </div>
    </div>
    <div class="row-between">
    ${one('history', 'Activity', 'receipt', 'outline', attr('scope', 'mine'))}
    </div>
   </div>
   ${
     mine.length || assisted.length || duets.length || waiting.length
       ? ''
       : `<section class="empty-crate">
     <div class="empty-stack" aria-hidden="true">
        ${[2, 1, 0].map((j) => (state.records[j] ? sleeve(state.records[j], state.operator, { small: true }) : '')).join('')}
     </div>
     <div class="library-invite"><h2>Pick your first record</h2>
       <p>Play for a lower price or press your own track.</p>
       ${one('store', 'Browse the store', 'crate', 'primary')}
     </div>
   </section>`
   }
   ${section('In your collection', collected)}
   ${section('Listed for sale', listed)}
   ${saleHistory(room, duets, true)}
   ${saleHistory(room, assisted)}
   ${section('Cuts you passed on', waiting, false)}
   ${waiting.length ? '<p class="hint">These records still carry your assist. If a higher score takes its place, your part disappears from the offer.</p>' : ''}
   <section class="play-sleeve">
     <div>${icon('record', 34)}
       <div><h2>Play a record file</h2><p>Drop a signed PNG here.</p></div>
     </div>
     ${one('open-png', 'Open a file', 'folder', 'outline')}
   </section>
   </div></div>`;
}

export function managePanel(room, r, back) {
  if (ownerOf(r) !== room.actor)
    return panel(
      'Ownership changed',
      `${recordBar(room, r)}
    <p>This record belongs to another guest now.</p>${full('select', 'View record', 'record', 'primary', dataID(r))}`,
      { back },
    );
  const reserved = isActive(r, room.now()),
    mine = reserved && r.run.player === room.actor;
  const other = reserved && !mine;
  const attrs = dataID(r);
  const item = (cmd, symbol, label, hint) => menuItem(cmd, symbol, label, hint, attrs);
  const launch = mine ? 'return' : r.external ? 'depositToken' : r.ask ? 'unlist' : 'start';
  const label = mine
    ? 'Resume session'
    : r.external
      ? 'Return to store'
      : r.ask
        ? 'Unlist record'
        : 'Record Side B';
  const purchase = r.sale.buyer === room.actor ? r.sale : null;
  const sale = purchase ? line('Paid', money(purchase.price)) : null;
  const details = [
    line(
      'Status',
      r.external
        ? 'In your wallet'
        : r.ask
          ? 'Listed at ' + money(quote(r).publicPrice)
          : 'Off the market',
    ),
    line(
      'Side B',
      r.lead.points ? (r.backing.points ? 'Duet · ' : '') + r.lead.points + '/64' : 'Unrecorded',
    ),
    sale,
    r.ask ? line('Lowest price', money(r.minimum)) : null,
  ].filter(Boolean);
  return panel(
    'Manage record',
    `${recordBar(room, r)}${pair(details)}
   ${
     other
       ? tip('A guest is playing. You can make changes after their session ends.', 'time')
       : rowButtons(
           one(
             launch,
             label,
             mine || launch === 'start' ? 'play' : r.external ? 'bank' : 'minus',
             'primary',
             attrs,
           ),
           one('select', 'View', 'record', 'outline', attrs),
         )
   }
   ${menu(
     !r.ask && !reserved && !r.external
       ? item('list', 'tag', 'List for sale', 'Choose your ask and lowest price.')
       : '',
     !r.ask && !reserved
       ? item(
           'gift',
           'gift',
           r.external ? 'Send token' : 'Give to a guest',
           r.external ? 'Transfer this SPL token between wallets.' : 'Transfer ownership for free.',
         )
       : '',
     !r.ask && !r.external && !reserved
       ? item('withdrawToken', 'bank', 'Move to wallet', 'Withdraw the token to your guest address.')
       : '',
     item('export', 'download', 'Download music', 'Save a playable record or a WAV file.'),
     item('share', 'share', 'Share record', 'Invite another listener.'),
     item('record-story', 'time', 'Record story', 'Trace performances, prices and ownership.'),
     item('info', 'info', 'Record details', 'See both sides, the mint and signed receipts.'),
   )}`,
    { back, art: r.artwork },
  );
}

export function listenFrom(room, r) {
  return r.backing.points ? 'Side B · Duet' : r.lead.points ? 'Side B · Solo' : 'Side A · Original';
}

function creditsFor(room, r) {
  const guest = (id) => esc(nameFor(room.state, id, room.actor));
  const line = (role, take) =>
    `<span><small>${role}</small> ${guest(take.player)} <b>${take.points}/64</b></span>`;
  if (!r.lead.points) return `<span><small>Pressed by</small> ${guest(r.artist)}</span>`;
  const played = !!r.proof.sale && r.proof.lead === r.proof.sale;
  return (
    line(played ? 'Buyer' : 'Lead', r.lead) +
    (r.backing.points
      ? line(played && r.backing.player === r.sale.helper ? 'Helper' : 'Reply', r.backing)
      : '')
  );
}

export function confirmedPurchase(room, r, id) {
  return !!(
    id &&
    r?.proof?.latest === id &&
    r.proof.sale === id &&
    r.sale?.buyer === room.actor &&
    r.owner === room.actor &&
    !r.ask &&
    r.sale.price > 0
  );
}

// The shared cut changes the starting price. Only the extra saving at
// the buyer's actual score determines the payment to a different player.
function assistedPurchase(sale) {
  const solo = price(sale.original, sale.minimum, 0, sale.score).total;
  const extra = solo - sale.price;
  const source = sale.helper === sale.buyer ? 'your earlier take' : 'the helper';
  const saved = sale.original - sale.price;
  const savings =
    extra && sale.score
      ? `You saved ${credits(saved)} cr, including ${credits(extra)} cr from ${source}.`
      : extra
        ? `You saved ${credits(saved)} cr thanks to ${source}.`
        : `You saved ${credits(saved)} cr on your own.`;
  return `<div class="duet-purchase">
    <div class="duet-result">
      <div><span>Original ask</span><b>${money(sale.original)}</b></div>
      ${sale.score ? `${icon('right', 18)}<div><span>Solo price</span><b>${money(solo)}</b></div>` : ''}
      ${icon('right', 18)}
      <div><span>You paid</span><b>${money(sale.price)}</b></div>
    </div>
    <p>${savings}</p>
    <div class="duet-split">
      <span>${icon('record', 17)} Seller <b>${money(sale.price - sale.reward)}</b></span>
      <span>${icon('headphones', 17)} Helper <b>${money(sale.reward)}</b></span>
    </div>
  </div>`;
}

export function successPanel(room, r, id, kind = 'buy', reveal = false, recovered = false) {
  const bought = kind === 'buy',
    passed = kind === 'assist',
    made = kind === 'press',
    owner = kind === 'overdub';
  if (bought && !confirmedPurchase(room, r, id))
    return panel(
      'Check your purchase',
      `<p>The shop could not match the sale to this guest. Check your records before trying again.</p>${full('collection', 'My records', 'shelf')}`,
    );
  const title = bought
    ? 'It’s yours!'
    : passed
      ? 'You passed it on'
      : made
        ? 'Freshly pressed'
        : owner
          ? 'Side B saved'
          : 'Record updated';
  const paid = r.sale;
  const attrs = dataID(r);
  const note = passed
    ? `The next player starts ${money(r.ask - quote(r).publicPrice)} below the seller’s ask. A stronger pass replaces your part and your chance to earn a share.`
    : made
      ? 'Record Side B or list your new pressing.'
      : owner
        ? 'Your performance is on Side B.'
        : r.backing.points
          ? 'Both performances are on Side B.'
          : r.lead.points
            ? r.lead.player === room.actor
              ? 'Your take is on Side B.'
              : 'The previous take is on Side B.'
            : 'Play along to add your take to Side B.';
  const stats = bought
    ? paid.assistance
      ? assistedPurchase(paid)
      : pair([
          paid.price < paid.original ? line('Original ask', money(paid.original)) : '',
          paid.price < paid.original
            ? line('You saved', money(paid.original - paid.price), 'win')
            : '',
          line('You paid', money(paid.price), 'emphasis'),
          line('Seller received', money(paid.price - paid.reward)),
        ])
    : passed
      ? pair([
          line('Your score', r.assist.points + '/64'),
          line('New asking price', money(quote(r).publicPrice), 'emphasis win'),
        ])
      : '';
  return panel(
    title,
    `<div class="celebration" style="${skin(r.artwork)}" data-record="${r.serial}" ${passed ? attr('pass', id) : ''}>
    ${setting(r, 'celebration-setting')}
    ${celebrate(18)}
    <div class="on-deck">${vinyl(r)}
      <div class="sleeve">${sleeve(r, room.state.operator, { small: true })}</div>
    </div>
    <div class="celebration-copy">
      <span>BTA–${pad(r.serial)} · 1 OF 1</span><h3>${esc(r.title)}</h3>
      <span>${icon('check', 15)} ${passed ? 'Assist · ' + r.assist.points + '/64' : listenFrom(room, r)}</span>
    </div>
    ${bought && reveal ? action('skip-reveal', icon('skip', 13) + 'Skip', 'skip-reveal', 'aria-label="Skip purchase animation"') : ''}
  </div>
  ${bought && recovered ? tip('Connection interrupted. We verified your purchase from the signed receipt. You paid once.', 'success') : ''}
  ${bought ? `<div class="pressing-credits">${creditsFor(room, r)}</div>` : ''}
  ${passed ? `<div class="form-stack" data-open-pass="${r.revision}">` : ''}
  ${bought && r.lead.points ? '' : `<p>${note}</p>`}${stats}
  ${
    passed
      ? rowButtons(
          one('share', 'Invite a friend', 'share', 'primary', attrs),
          one('select', 'View', 'record', 'outline', attrs),
        )
      : rowButtons(
          one(
            made ? 'start' : 'listen',
            made ? 'Record Side B' : r.lead.points ? 'Play Side B' : 'Play Side A',
            'play',
            'primary',
            attrs + attr('side', r.lead.points ? 'b' : 'a'),
          ),
          one('manage', 'Manage', 'settings', 'outline', attrs),
        )
  }
  ${songButton(r, {
    wide: true,
    extra: passed ? 'data-assist' : '',
    feature: passed
      ? 'part'
      : r.lead.player === room.actor && r.lead.points
        ? r.backing.points
          ? 'duet'
          : 'part'
        : '',
  })}
  ${passed ? otherGuest(room, r.serial) : ''}
  ${(bought || passed) && canPrintChallenge(r) ? cardLink(r) : ''}
  ${passed ? '</div>' : ''}
  ${
    bought
      ? `<div class="purchase-tools">
    ${one('save-art', 'Save sleeve PNG', 'download', 'outline', attrs + attr('proof', id))}
    ${one('share', 'Share', 'share', 'outline', attrs)}
    ${one('collection', 'My records', 'shelf', 'outline')}
  </div>`
      : ''
  }
  ${menu(
    !passed
      ? menuItem('export', 'download', 'Download this record', 'Player, PNG, WAV or MIDI', attrs)
      : '',
    menuItem(
      'record-story',
      'time',
      'Record story',
      'Hear previous takes and follow this mint.',
      attrs,
    ),
    receiptLink(
      id,
      passed
        ? 'Assist receipt'
        : made
          ? 'Pressing receipt'
          : owner
            ? 'Performance receipt'
            : 'Sale receipt',
      'Check signatures and download the replay.',
    ),
  )}`,
    {
      art: r.artwork,
      classes: 'success-panel' + (bought ? ' purchase-panel' + (reveal ? ' revealing' : '') : ''),
    },
  );
}

export function purchasePanel(room, r, back) {
  const price = quote(r).publicPrice;
  const funds = balanceOf(room);
  const id = dataID(r) + attr('revision', r.revision) + attr('expected', price);
  const helper = r.assist.player;
  const amount = helper && helper !== room.actor ? Math.floor((r.ask - price) / 10) : 0;
  const lines = [
    line('Asking price', money(r.ask)),
    price < r.ask ? line('Assist discount', '−' + money(r.ask - price), 'win') : '',
    amount ? line('Included helper share', money(amount)) : '',
    line('Your credits', money(funds)),
    line('Total', money(price), 'emphasis'),
  ];
  return panel(
    'Buy this record?',
    `${recordBar(room, r)}${pair(lines)}
    <p>${helper ? 'This price includes the shared cut. ' : ''}You can play for free first to try for a lower price. The seller’s minimum is <b>${money(r.minimum)}</b>.</p>
    ${funds < price ? tip(`Short by ${money(price - funds)}. ${funds >= r.minimum ? 'Play to bring the price down.' : 'Check the balance in your guest wallet.'}`, 'error') : ''}
    ${full('confirm-buy', 'Buy for ' + credits(price) + ' cr', 'bag', 'primary', id + (funds < price ? ' disabled' : ''))}
    ${rowButtons(one('close', 'Cancel', '', 'subtle'), one('start', 'Play for less', 'play', 'outline', dataID(r)))}
    <p class="hint">Local test credits. No real money changes hands.</p>`,
    { back, classes: 'confirm-order' },
  );
}
export function listPanel(room, r, back) {
  const guess = r.sale.original || 12800,
    floor = r.sale.minimum || 6400;
  return panel(
    'List for sale',
    `${recordBar(room, r)}
    <form data-form="list" class="form-stack" ${dataID(r)} ${attr('revision', r.revision)}>
    ${listingInputs(guess / 100, floor / 100)}
    <div class="list-quote">
      <span>With half the points</span><strong data-half>${money(price(guess, floor, 0, 32).total)}</strong>
    </div>
    ${tip('A buyer can lower the price by playing. Your minimum is protected even if another guest earns a share.', 'secure')}
    ${submit('List record', 'tag')}</form>`,
    { back },
  );
}
export function changePanel(room, r, cmd, back) {
  const data = {
    unlist: [
      'Remove listing?',
      `You’ll keep the record.${r.assist.points ? ' The current assist will be cleared.' : ''} You can set a new price later.`,
      'Unlist record',
      'minus',
    ],
    withdrawToken: [
      'Move to wallet?',
      'The store will release the record and transfer its only SPL token to your local guest wallet. Return it to record or sell it again.',
      'Move token',
      'bank',
    ],
    depositToken: [
      'Return to store?',
      'Transfer this token back to the record’s custody account. You keep ownership and can play or list it again.',
      'Return record',
      'record',
    ],
  }[cmd];
  return panel(
    data[0],
    `${recordBar(room, r)}
    <p>${data[1]}</p>${cmd === 'unlist' ? '' : pair([line('Local mint', keyButton(r.mint, 'mint')), line('Guest wallet', keyButton(room.actor, 'guest address'))])}
    ${rowButtons(one('close', 'Cancel', '', 'outline'), one('execute-change', data[2], data[3], 'primary', dataID(r) + attr('revision', r.revision) + attr('change', cmd)))}`,
    { back },
  );
}
export function giftPanel(room, r, back) {
  const guests = room.state.players.filter((m) => m.key !== room.actor);
  const mode = r.external ? 'Send token' : 'Give record';
  const body = guests.length
    ? `<form data-form="gift" class="form-stack" ${dataID(r)} ${attr('revision', r.revision)}>
    <label class="field">Recipient in this store
      <select name="recipient" required><option value="">Choose a guest</option>${guests.map((m) => `<option value="${esc(m.key)}">Guest ${esc(clip(m.key, 8))}</option>`).join('')}</select>
    </label>
    <div class="recipient" hidden></div>
    ${submit('Review transfer', 'arrow')}
  </form>`
    : tip(
        'No other guests have joined. Open another guest and choose “Join store” in the wallet, then return here.',
        'user',
      );
  return panel(
    mode,
    `${recordBar(room, r)}
    <p>${r.external ? 'Send the one-of-one SPL token from your guest wallet to another.' : 'Transfer this record, including both sides, to another guest for free.'}</p>
    ${body}
    ${otherGuest(room, r.serial)}
    ${!guests.length ? full('refresh-gift', 'Check for new guests', 'retry', 'outline', dataID(r)) : ''}`,
    { back },
  );
}
export function confirmGiftPanel(room, r, recipient, back) {
  const attrs = dataID(r) + attr('revision', r.revision) + attr('recipient', recipient);
  return panel(
    'Confirm transfer',
    `${recordBar(room, r)}
    <div class="recipient"><span>Send to</span><code>${esc(recipient)}</code></div>
    ${tip('You will give up ownership. You cannot reverse this transfer yourself.', 'error')}
    ${rowButtons(one('previous', 'Back', '', 'outline'), one('confirm-gift', r.external ? 'Send token' : 'Give record', 'gift', 'primary', attrs))}`,
    { back },
  );
}

function canPrintChallenge(r) {
  if (practiceEntry(r)) return true;
  if (r.ask && !r.lead.points) return !!practiceBase(r);
  return (
    !r.sale.score &&
    r.proof.sale &&
    r.proof.sale === r.proof.latest &&
    !!practiceBase({ ...r, ask: r.sale.original, minimum: r.sale.minimum })
  );
}
function cardLink(r) {
  return full(
    'share-card',
    'Share playable card',
    'share',
    'outline card-launch',
    dataID(r) + attr('proof', r.proof.latest),
  );
}
export function sharePanel(room, r, back) {
  const link = shareLink(r.serial);
  const assisted = r.assist.points > 0;
  const ownPass = assisted && room.actor === r.assist.player;
  const heading = ownPass ? 'Finish my Side B' : 'Share record';
  const words = ownPass
    ? `Finish my Side B on “${r.title}”. I took ${credits(r.ask - quote(r).publicPrice)} cr off the price.`
    : assisted
      ? `Add your part to “${r.title}”. Another player lowered the starting price to ${credits(quote(r).publicPrice)} cr.`
      : r.ask
        ? `Can you beat the ask on “${r.title}”? Play 16 seconds of ${ASSETS[r.asset]}/USD.`
        : `Listen to “${r.title}”, a one-of-one record from 16 seconds of ${ASSETS[r.asset]}/USD.`;
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  const entry = practiceEntry(r);
  return panel(
    heading,
    `${recordBar(room, r)}
    <p>${esc(words)}</p>
    <div class="copybox"><input id="share-link" aria-label="Record link" readonly value="${esc(link)}">
    ${one('copy', 'Copy', 'copy', 'primary', attr('copy', link))}</div>
    ${
      local
        ? tip(
            'This link opens on this device. Use the second guest to try a duet or download a self-contained player to share elsewhere.',
            'link',
          )
        : one('copy', 'Copy invitation', 'share', 'outline', attr('copy', words + ' ' + link))
    }
    ${otherGuest(room, r.serial)}
    ${entry ? practiceShare({ ...entry, imported: entry.record.run.player !== room.actor }) : canPrintChallenge(r) ? cardLink(r) : ''}
    ${full('save-art', 'Save playable sleeve PNG', 'record', 'primary', dataID(r) + attr('proof', r.proof.latest))}
    ${full('export', 'Download music', 'download', 'outline', dataID(r))}`,
    { back },
  );
}
