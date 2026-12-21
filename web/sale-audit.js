import { decodeMarket } from '../shared/accounts.js';
import { from64 } from '../shared/consent.js';
import { tapMeasurements } from '../shared/metrics.js';
import { BEAT, KEYS } from '../shared/rules.js';
import { soloOffers } from './duet.js';

// Input is the result of openEdition. Do not infer a handoff from a title,
// a matching price or the most recent resale. These checks refer to the
// two players in the recorded pass → purchase, on that sale's own terms.
export function saleAudit(checked, links) {
  const { r, story, verified } = checked;
  const row = verified.get(links.lead);
  const pass = verified.get(links.backing);
  const expect = (ok) => {
    if (!ok) throw Error('Could not reconcile the signed pass and sale.');
  };
  expect(story?.first && row?.p.action === 'buy' && pass?.p.action === 'finish');
  const { sale, quote } = story;
  const { seller, buyer, helper } = sale;
  expect(new Set([seller, buyer, helper]).size === 3);
  expect(
    row.p.assistReceipt === pass.receipt.signature &&
      pass.p.snapshot.recordAfter === row.p.playbackSeed.record,
  );
  expect(
    row.p.mint === r.mint &&
      pass.p.mint === r.mint &&
      row.after.owner === buyer &&
      pass.after.owner === seller &&
      row.after.lead.player === buyer &&
      row.after.backing.player === helper &&
      row.after.trades === pass.after.trades + 1,
  );
  const before = decodeMarket(from64(row.p.snapshot.marketBefore));
  const after = decodeMarket(from64(row.p.snapshot.marketAfter));
  const sum = (market) => market.members.reduce((v, user) => v + user.balance, 0);
  expect(
    before.deposits === after.deposits &&
      before.tradeCount + 1 === after.tradeCount &&
      sum(before) === before.deposits &&
      sum(after) === after.deposits,
  );
  const changes = Object.entries({ buyer, seller, helper }).map(([role, address]) => {
    const user = before.members.find((m) => m.key === address);
    const next = after.members.find((m) => m.key === address);
    expect(user && next);
    return {
      role,
      address,
      before: user.balance,
      after: next.balance,
      delta: next.balance - user.balance,
    };
  });
  const solo = soloOffers(story).at(-1).amount;
  expect(
    changes[0].delta === -sale.price &&
      changes[1].delta === quote.seller &&
      changes[2].delta === sale.reward &&
      quote.seller >= story.minimum &&
      changes.reduce((total, entry) => total + entry.delta, 0) === 0 &&
      solo - sale.price === quote.extra &&
      Math.floor(quote.extra / 10) === sale.reward,
  );
  const { rows, timings, slowest } = tapMeasurements(checked, links);
  const paidFees = rows.reduce((total, entry) => total + entry.fee, 0);
  const turn = (role) => rows.filter((x) => x.turn === role).reduce((v, x) => v + x.points, 0);
  expect(turn('pass') === sale.assistance && turn('b') === sale.score);
  return {
    timings,
    feesLamports: paidFees,
    confirmedWithinBeat: rows.filter((x) => x.rpcMs < BEAT).length,
    slowest: { ...slowest, wanted: KEYS[r.lanes[slowest.beat - 1]] },
    rows,
    changes,
    deposited: after.deposits,
    trades: [before.tradeCount, after.tradeCount],
    mint: row.after.mint,
    owner: row.after.owner,
    custody: row.after.custody,
    ask: story.ask,
    minimum: story.minimum,
    passed: quote.publicPrice,
    solo,
    paid: sale.price,
    seller: quote.seller,
    helper: sale.reward,
    extra: quote.extra,
  };
}
