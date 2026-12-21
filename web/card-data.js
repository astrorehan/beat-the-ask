import { encodePress } from './shared-cut.js';
import { credits, price, review } from '../shared/rules.js';
import { practiceFragment } from './arcade-link.js';
import { arcadeCut } from './catalog-cut.js';
import { handoffPrice } from './arcade-file.js';
import { shareTarget } from './qr.js';
import { pad } from './ui.js';

export function practiceBase(r, catalog) {
  if (!r.ask) return null;
  const cut = arcadeCut(r, catalog);
  if (cut) return { ...r, cut };
  try {
    return { ...r, sharedCut: encodePress(r) };
  } catch {
    return null;
  }
}

// Use a catalog ID only for the exact same bundled pressing and terms.
// When a sale is present, the played part must be the one cut by the buy.
export function practiceEntry(r, catalog) {
  if (r.assist.points) {
    const base = practiceBase(r, catalog);
    return base ? { record: { ...base, run: r.assist }, turn: 1 } : null;
  }
  const sale = r.sale;
  if (
    !sale?.score ||
    !r.proof?.sale ||
    r.proof.lead !== r.proof.sale ||
    r.lead.player !== sale.buyer ||
    r.lead.points !== sale.score
  )
    return null;
  const duet = !!sale.assistance;
  if (duet && (r.backing.player !== sale.helper || r.backing.points !== sale.assistance)) return null;
  const base = practiceBase({ ...r, ask: sale.original, minimum: sale.minimum }, catalog);
  if (!base) return null;
  return {
    record: { ...base, run: r.lead, assist: duet ? r.backing : r.assist },
    turn: duet ? 2 : 0,
  };
}

export function signedTarget(checked, links, catalog) {
  const { r, story } = checked;
  if (r.assist.points) {
    const entry = practiceEntry({ ...r, proof: links }, catalog);
    return entry ? { entry } : null;
  }
  const latest = checked.verified.get(links.latest)?.check.sale?.sale;
  if (story?.sale.score && (!story.sale.assistance || story.first)) {
    // A later direct resale may keep the original duet. Challenge the
    // original paid price only. The newer direct purchase has no score.
    const entry = practiceEntry(
      { ...r, sale: story.sale, proof: { ...links, sale: links.lead } },
      catalog,
    );
    if (entry)
      return {
        entry,
        sale: story.sale,
        resale: latest && links.latest !== links.lead ? latest.price : null,
      };
  }
  if (latest && !latest.score) {
    const record = practiceBase({ ...r, ask: latest.original, minimum: latest.minimum }, catalog);
    if (!record) return null;
    if (latest.assistance) {
      if (record.lead.player !== latest.helper || record.lead.points !== latest.assistance)
        return null;
      return { entry: { record: { ...record, run: record.lead }, turn: 1 }, sale: latest };
    }
    return { record, sale: latest };
  }
  if (r.ask && !r.lead.points) {
    const record = practiceBase(r, catalog);
    if (record) return { record };
  }
  return null;
}

const money = (n) => credits(n) + ' cr';
export function cardData({ entry, record, sale, resale, cluster }, here = location) {
  const r = entry?.record ?? record;
  const pass = entry?.turn === 1;
  const backing = entry?.turn === 2 ? r.assist : null;
  const lead = entry ? r.run : null;
  const points = lead ? review(lead.notes).points : 0;
  const aid = backing ? review(backing.notes).points : 0;
  const q = price(r.ask, r.minimum, aid, points);
  const goal = pass ? handoffPrice({ ...r, run: { points } }) : q.total;
  if (
    sale &&
    (goal !== sale.price ||
      r.ask !== sale.original ||
      r.minimum !== sale.minimum ||
      (pass
        ? sale.assistance !== points || sale.score !== 0
        : sale.score !== points || sale.assistance !== aid))
  )
    throw Error('The price does not match this performance.');
  const code = entry
    ? practiceFragment(entry)
    : r.sharedCut
      ? '#press=v1.' + r.sharedCut + '.3'
      : '#play=' + r.serial;
  const target = shareTarget(code, here);
  const challenge = pass
    ? 'Finish the duet'
    : goal === r.minimum
      ? 'Match this price'
      : 'Beat this price';
  const invitation = pass
    ? 'Finish my duet'
    : (goal === r.minimum ? 'Match' : 'Beat') + ' ' + money(goal);
  const prefix = cluster === 'devnet' ? 'Devnet' : cluster ? 'Local shop' : 'Practice';
  const sentence = `${invitation} on “${r.title}” · BTA–${pad(r.serial)}. ${pass ? 'Start at ' + money(goal) + '.' : 'Start at ' + money(q.publicPrice) + '.'} 32 beats, 16 seconds. Play Beat the Ask for free.`;
  const post =
    sentence +
    '\n' +
    (target.online ? target.value : 'Open the QR image in Beat the Ask → My takes → Open code.');
  return {
    r,
    pass,
    backing,
    lead,
    points,
    aid,
    q,
    goal,
    sale,
    resale,
    challenge,
    invitation,
    prefix,
    target,
    sentence,
    post,
  };
}
