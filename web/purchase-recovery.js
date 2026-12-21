import { decodeRecord } from '../shared/accounts.js';
import { encodeSorted } from '../shared/canonical.js';
import { from64, to64 } from '../shared/consent.js';
import { checkReceipt } from './check-receipt.js';

// The old offer and the approved bytes live only in this pending request.
// Ownership, a price match or an SSE notification alone cannot acknowledge it.
export function purchaseCandidate(state, { before, intent, proposal }) {
  const { actor, serial, params } = intent;
  if (
    intent.action !== 'buy' ||
    !state ||
    state.eventId <= before.eventId ||
    ['operator', 'market', 'program', 'binary', 'cluster'].some((k) => state[k] !== before[k])
  )
    return null;
  const r = state.records.find((r) => r.serial === serial);
  const id = r?.proof?.sale;
  if (
    !id ||
    id !== r.proof.latest ||
    r.mint !== proposal.mint ||
    r.revision !== params.revision + 1 ||
    r.ask ||
    r.external ||
    r.owner !== actor ||
    r.sale.buyer !== actor ||
    r.sale.price !== params.expected
  )
    return null;
  return state.history.some(
    (event) =>
      event.id === id &&
      event.action === 'buy' &&
      event.serial === serial &&
      event.actor === actor &&
      event.signature === r.lastTx?.signature,
  )
    ? r
    : null;
}

export async function verifyPurchase(pending, record, envelope) {
  const { before, intent, proposal, approved } = pending;
  const { payload: p } = envelope;
  const mismatch = () => {
    throw Error('The receipt did not match the approved purchase.');
  };
  if (
    p?.action !== 'buy' ||
    p.actor !== intent.actor ||
    p.serial !== intent.serial ||
    p.record !== record.address ||
    p.mint !== proposal.mint ||
    p.transaction.signature !== record.lastTx.signature ||
    p.settlement?.label !== 'save-both' ||
    !p.snapshot.recordSynced ||
    !p.snapshot.marketSynced
  )
    mismatch();
  const result = await checkReceipt(envelope, before, record.proof.sale);
  // inspectProposal accepts exactly two signers in operator, guest order.
  // Check the complete message, including its unique memo and blockhash,
  // and the precise guest signature sent with the missing confirmation.
  const bytes = from64(p.transaction.bytes);
  if (
    bytes[0] !== 2 ||
    to64(bytes.subarray(65, 129)) !== approved.signature ||
    to64(bytes.subarray(129)) !== proposal.message ||
    result.sale.played !== intent.params.played ||
    result.sale.sale.price !== intent.params.expected
  )
    mismatch();
  const after = decodeRecord(from64(p.snapshot.recordAfter));
  if (Object.keys(after).some((key) => encodeSorted(after[key]) !== encodeSorted(record[key])))
    mismatch();
}
