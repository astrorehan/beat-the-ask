import { decodeMarket, decodeRecord } from '../shared/accounts.js';
import { from64 } from '../shared/consent.js';
import { price, offerTrail, validListing } from '../shared/rules.js';

// Derived locally from the signed buy, the seller's record and the two
// market snapshots. A receipt is history, never a current balance.
function expect(value) {
  if (!value) throw Error('The signed purchase and the recorded sale do not agree.');
}
export function payment(payload, args) {
  const { actor, operator, mint, serial, snapshot: s } = payload;
  const before = decodeRecord(from64(s.recordBefore));
  const after = decodeRecord(from64(s.recordAfter));
  const start = decodeMarket(from64(s.marketBefore));
  const end = decodeMarket(from64(s.marketAfter));
  const fields = new DataView(args.buffer, args.byteOffset, args.byteLength);
  const revision = fields.getUint32(8, true),
    when = Number(fields.getBigUint64(12, true));
  const played = args[20] === 1,
    total = fields.getUint32(21, true);
  const { owner: seller, assist, run, ask, minimum } = before;
  const score = played ? run.points : 0;
  const helper = assist.player;
  const payable = helper && helper !== actor && helper !== seller;
  const q = price(ask, minimum, assist.points, score, !!payable);
  const sale = after.sale;
  expect(
    before.authority === operator &&
      after.authority === operator &&
      before.serial === serial &&
      after.serial === serial &&
      before.mint === mint &&
      after.mint === mint &&
      validListing(ask, minimum),
  );
  expect(
    revision === before.revision &&
      after.revision === revision + 1 &&
      seller !== actor &&
      after.owner === actor &&
      after.trades === before.trades + 1 &&
      after.ask === 0 &&
      after.minimum === 0,
  );
  expect(
    args[20] <= 1 &&
      played === !!payload.start &&
      (!played || run.player === actor) &&
      total === q.total,
  );
  expect(
    sale.when === when &&
      sale.seller === seller &&
      sale.buyer === actor &&
      sale.helper === helper &&
      sale.score === score &&
      sale.assistance === assist.points &&
      sale.original === ask &&
      sale.minimum === minimum &&
      sale.price === q.total &&
      sale.reward === q.helper &&
      q.seller >= minimum,
  );
  expect(
    start.authority === operator &&
      end.authority === operator &&
      start.deposits === end.deposits &&
      end.tradeCount === start.tradeCount + 1 &&
      start.members.length === end.members.length,
  );
  const balances = new Map(start.members.map((m) => [m.key, m]));
  expect(
    balances.size === start.members.length &&
      balances.has(actor) &&
      balances.has(seller) &&
      (!helper || balances.has(helper)),
  );
  for (const [i, changed] of end.members.entries()) {
    const old = start.members[i],
      key = old.key;
    const amount = key === actor ? -total : key === seller ? q.seller : key === helper ? q.helper : 0;
    expect(
      changed.key === key &&
        changed.balance === old.balance + amount &&
        changed.royalties === old.royalties + (key === helper ? q.helper : 0),
    );
  }
  return {
    played,
    ask,
    minimum,
    quote: q,
    sale,
    notes: played ? run.notes : null,
    assist: assist.notes,
  };
}

// Rebuild the price after each beat, including silence. Position 0 is
// the starting price. Position 32 is the offer or the final payment.
export function priceTrail({ ask, minimum, sale, notes, assist, first }, pass = false) {
  const pattern = pass ? assist : notes;
  const assistance = pass ? first.points : sale.assistance;
  return offerTrail(ask, minimum, assistance, pattern);
}
