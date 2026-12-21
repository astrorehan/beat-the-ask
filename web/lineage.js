import { decodeRecord } from '../shared/accounts.js';
import { from64, readMessage, tokenAddress, SPL } from '../shared/consent.js';
import { checkReceipt } from './check-receipt.js';
import { sameEdition } from './edition.js';

const requireMatch = (ok) => {
  if (!ok) throw Error('These receipts do not describe the same record. Reopen its story.');
};

function walletDestination(p) {
  const bytes = from64(p.transaction.bytes);
  const { instructions } = readMessage(bytes.slice(1 + 64 * bytes[0]));
  const ix = instructions.find((ix) => ix.program === SPL);
  const wallet = p.lineage?.destination ?? instructions[0]?.accounts[2];
  const dest = tokenAddress(wallet, p.mint);
  const src = tokenAddress(p.actor, p.mint);
  // Token TransferChecked of exactly one indivisible unit. The record PDA
  // itself stays unchanged while the token is outside the shop.
  requireMatch(
    ix &&
      ix.accounts.join() === [src, p.mint, dest, p.actor].join() &&
      ix.data.join() === '12,1,0,0,0,0,0,0,0,0' &&
      wallet !== p.actor,
  );
  return wallet;
}

function cursorFor(record) {
  const { press, assist, lead, backing, latest } = record.proof;
  const head = record.story ?? {
    id: latest,
    count: 1,
    moves: 0,
    wallets: 0,
    partial: latest !== press,
  };
  return { ...head, proof: { press, assist, lead, backing, latest: head.id } };
}

// Load a small page only on request. The first link comes from the shop.
// Every earlier link, including its voice sources, comes from the next
// signed receipt. No note arrays or claimed prices from the feed are used.
export async function storyPage(room, current, start = cursorFor(current), active = () => true) {
  const rows = [];
  const state = room.state;
  const press = current.proof.press;
  let cursor = start;
  while (cursor && rows.length < 6) {
    if (!active()) return null;
    const { id, count, moves, wallets, partial, proof } = cursor;
    requireMatch(id && proof.latest === id && count > 0 && moves >= wallets && wallets >= 0);
    const receipt = await room.receipt(id);
    if (!active()) return null;
    if (!receipt) throw Error('A record receipt is unavailable. Try again later.');
    const check = await checkReceipt(receipt, state, id);
    const p = receipt.payload;
    const { lineage: l, action, actor } = p;
    const record = decodeRecord(from64(p.snapshot.recordAfter));
    requireMatch(
      p.serial === current.serial && p.mint === current.mint && sameEdition(record, current),
    );
    const pressed = action === 'press' || action === 'press_archive';
    requireMatch(pressed === (id === press));
    const before = pressed ? null : decodeRecord(from64(p.snapshot.recordBefore));
    if (before) requireMatch(sameEdition(record, before));
    let kind = action;
    if (action === 'finish') {
      if (record.assist.points > before.assist.points && actor === record.assist.player)
        kind = 'pass';
      else if (
        record.lead.points &&
        actor === record.lead.player &&
        (l?.kind === 'cut' || JSON.stringify(record.lead) !== JSON.stringify(before.lead))
      )
        kind = 'cut';
    }
    if (l) {
      requireMatch(
        l.count === count &&
          l.moves === moves &&
          l.wallets === wallets &&
          l.partial === partial &&
          kind === l.kind &&
          !!l.previous === count > 1,
      );
    } else requireMatch(count === 1 && (partial || pressed));
    const recipient = kind === 'sendToken' ? walletDestination(p) : record.owner;
    const changed =
      !!before &&
      ['lead', 'backing'].some(
        (part) => JSON.stringify(record[part]) !== JSON.stringify(before[part]),
      );
    rows.push({
      id,
      kind,
      actor,
      time: p.time,
      recipient,
      changed,
      before,
      record: { ...record, proof },
      signatures: check.signatures,
    });
    if (l?.previous) {
      cursor = {
        id: l.previous.latest,
        count: count - 1,
        wallets: wallets - Number(kind === 'sendToken'),
        moves: moves - Number(['buy', 'sendToken', 'gift'].includes(kind)),
        partial,
        proof: { ...l.previous, press },
      };
    } else if (partial && !pressed) {
      // Preserve a pre-upgrade origin without claiming a gapless history.
      cursor = {
        id: press,
        count: 1,
        moves: 0,
        wallets: 0,
        partial: false,
        proof: { press, latest: press },
      };
    } else {
      requireMatch(pressed && !moves && !wallets);
      cursor = null;
    }
  }
  return { rows, next: cursor };
}
