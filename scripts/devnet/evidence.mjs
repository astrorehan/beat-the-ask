// A signed receipt is not enough for a public link. Independently fetch
// the base transaction, rebuild the delegation and inspect its inner call.
import { Transaction, PublicKey } from '@solana/web3.js';
import { DELEGATION_PROGRAM_ID } from '@magicblock-labs/ephemeral-rollups-sdk';
import { TOKEN_PROGRAM_ID, AccountLayout, MintLayout } from '@solana/spl-token';
import bs58 from 'bs58';
import { MEMO } from '../../server/runtime.mjs';
import { Contract, PROGRAM, edition } from '../../server/instructions.mjs';
import { decodeRecord, decodeMarket } from '../../shared/accounts.js';
import { samples } from '../../shared/samples.js';
import { checkReceipt } from '../../web/check-receipt.js';
import { unseal } from '../../server/storage.mjs';
import { deployed, devnetBuild, localBuild } from './binary.mjs';
import { checkSettlement, settlementAt } from '../../server/rpc/settlement.mjs';
import { ensure, validator as asia } from './target.mjs';

const pub = (k) => new PublicKey(k);
const id = (k) => pub(k).toBase58();
const request = { commitment: 'confirmed', maxSupportedTransactionVersion: 0 };
const trace = (rpc, signature) => rpc.getTransaction(signature, request);
const delegation = DELEGATION_PROGRAM_ID.toBase58();
const keysOf = (msg, meta) => {
  const table = msg.getAccountKeys({ accountKeysFromLookups: meta.loadedAddresses });
  return Array.from({ length: table.length }, (_, i) => id(table.get(i)));
};

// A fresh broadcast can still be confirming. On read-only rechecks, require
// finalized history at the exact signed slots on each respective network.
async function finalizedAt(rpc, steps, network) {
  const keys = steps.map((step) => step.signature);
  ensure(new Set(keys).size === steps.length, 'Repeated public transaction.');
  const { value } = await rpc.getSignatureStatuses(keys, { searchTransactionHistory: true });
  for (const [i, step] of steps.entries()) {
    const row = value[i];
    ensure(
      row?.confirmationStatus === 'finalized' && row.err === null && row.slot === step.slot,
      'Missing or inconsistent finality on ' + network + ' for ' + step.signature,
    );
  }
  return steps.length;
}

export async function checkFinality(rpc, recording, deploymentSlot) {
  const { press, pass, sale } = recording;
  const { marketDelegation, preparation, recordDelegation } = sale.payload;
  const steps = [
    marketDelegation,
    preparation,
    recordDelegation,
    ...[press, pass, sale].map((row) => row.payload.settlement.observedBase),
  ];
  if (sale.signature === samples.devnet.sale)
    steps.unshift({ signature: samples.devnet.deployment, slot: deploymentSlot });
  return finalizedAt(rpc, steps, 'Solana devnet');
}

export function checkRollupHistory(er, { press, pass, sale }) {
  const steps = [press, pass, sale].flatMap(({ payload: p }) =>
    [p.start, ...(p.taps ?? []), p.transaction, p.settlement].filter(Boolean),
  );
  ensure(
    steps.length === 72 && steps.every((step) => step.target === 'ephemeral'),
    'Expected the complete two-guest rollup recording.',
  );
  return finalizedAt(er, steps, 'MagicBlock Asia');
}

export async function checkDelegation(rpc, operator, validator, mint, row) {
  const observed = await trace(rpc, row.signature);
  ensure(
    observed?.meta && !observed.meta.err && observed.slot === row.slot,
    'No successful base delegation at the specified slot.',
  );
  const { message, signatures } = observed.transaction;
  ensure(
    signatures.length === 1 && signatures[0] === row.signature && row.target === 'base',
    'Different base signature.',
  );
  const signed = Transaction.from(Buffer.from(row.bytes, 'base64'));
  ensure(
    signed.verifySignatures() &&
      bs58.encode(signed.signature) === row.signature &&
      Buffer.from(message.serialize()).equals(signed.serializeMessage()),
    'Base transaction does not match the signed bytes.',
  );
  const label = mint ? 'delegate-record' : 'delegate-market';
  const memo = signed.instructions.at(-1);
  ensure(
    row.label === label &&
      memo?.programId.equals(MEMO) &&
      !memo.keys.length &&
      memo.data.toString().startsWith('BTA1 ' + label + ' '),
    'Unexpected delegation memo.',
  );
  const c = new Contract(pub(operator));
  const check = new Transaction({
    feePayer: pub(operator),
    recentBlockhash: signed.recentBlockhash,
  }).add(...c.delegate(pub(validator), mint), memo);
  ensure(
    check.serializeMessage().equals(signed.serializeMessage()),
    'The delegated account or validator is different.',
  );
  const all = keysOf(message, observed.meta);
  const inner = observed.meta.innerInstructions?.some(
    (group) =>
      group.index === 0 && group.instructions.some((ix) => all[ix.programIdIndex] === delegation),
  );
  ensure(inner, 'Missing inner instruction to the MagicBlock delegation program.');
  return {
    slot: observed.slot,
    signature: row.signature,
    account: id(mint ? edition(mint).address : c.market),
  };
}

export async function confirmIntegration({
  rpc,
  cluster,
  validator,
  recording,
  operator,
  ownership,
  er,
}) {
  ensure(
    cluster === 'local-rpc' || (cluster === 'devnet' && validator === asia),
    'Unexpected validator or cluster.',
  );
  const build = cluster === 'devnet' ? devnetBuild : localBuild;
  const live = await deployed(rpc, build);
  ensure(live?.binary === build.hash, 'Missing matching program deployment.');
  const { press, pass, sale } = recording;
  const c = new Contract(pub(operator));
  const state = { operator, market: id(c.market), cluster, binary: build.hash };
  const a = unseal(pass, 'bta.receipt.v1', operator);
  const b = unseal(sale, 'bta.receipt.v1', operator);
  ensure(press || cluster !== 'devnet', 'Missing devnet pressing.');
  if (press) {
    const listed = unseal(press, 'bta.receipt.v1', operator);
    ensure(
      listed.action === 'press_archive' &&
        listed.mint === b.mint &&
        listed.record === b.record &&
        listed.recordDelegation.signature === b.recordDelegation.signature &&
        listed.snapshot.recordAfter === a.playbackSeed.record,
      'Unexpected pressing or initial listing.',
    );
    await checkReceipt(press, state, press.signature);
  }
  ensure(
    a.action === 'finish' &&
      b.action === 'buy' &&
      b.assistReceipt === pass.signature &&
      a.mint === b.mint &&
      a.actor !== b.actor &&
      a.snapshot.recordAfter === b.playbackSeed.record &&
      a.record === b.record,
    'This is not a linked pass and sale.',
  );
  const first = await checkReceipt(pass, state, pass.signature);
  const second = await checkReceipt(sale, state, sale.signature);
  const { address, mint, custody } = edition(b.mint);
  ensure(
    b.record === id(address) && first.notes === 32 && second.notes === 32,
    'Missing guest performance.',
  );
  const [market, record] = await Promise.all([
    checkDelegation(rpc, operator, validator, null, b.marketDelegation),
    checkDelegation(rpc, operator, validator, b.mint, b.recordDelegation),
  ]);
  let continuation;
  if (ownership) {
    ensure(
      cluster === 'devnet' && er && sale.signature === samples.devnet.sale,
      'Unexpected resale evidence.',
    );
    const { verifyContinuation } = await import('./history.mjs');
    continuation = await verifyContinuation(
      { rpc, cluster, validator, recording, operator },
      ownership,
    );
    await checkDelegation(rpc, operator, validator, b.mint, continuation.base[4]);
    await finalizedAt(rpc, continuation.base, 'Solana devnet');
    await finalizedAt(er, continuation.rollup, 'MagicBlock Asia');
  }
  const [book, asset, token, escrow] = await rpc.getMultipleAccountsInfo(
    [c.market, address, mint, custody],
    'confirmed',
  );
  for (const account of [book, asset])
    ensure(
      account && (account.owner.equals(DELEGATION_PROGRAM_ID) || account.owner.equals(PROGRAM)),
      'Invalid store account owner.',
    );
  // A later sale legitimately changes the account bytes. Accept only the
  // pinned continuation, checked up to and including its last receipt.
  const end = continuation?.latest ?? b.snapshot;
  ensure(
    book.data.equals(Buffer.from(end.marketAfter, 'base64')) &&
      asset.data.equals(Buffer.from(end.recordAfter, 'base64')),
    'Published base state no longer equals the last verified sale.',
  );
  if (continuation) {
    const now = decodeRecord(asset.data);
    ensure(
      now.trades === 2 &&
        !now.external &&
        now.owner === b.actor &&
        now.sale.seller === a.actor &&
        now.sale.price === 12000,
      'Unexpected current buyer, custody or price.',
    );
    ensure(
      book.owner.equals(DELEGATION_PROGRAM_ID) && asset.owner.equals(DELEGATION_PROGRAM_ID),
      'Expected both accounts to be delegated again.',
    );
  }
  const latest = decodeRecord(Buffer.from(b.snapshot.recordAfter, 'base64'));
  const { sale: result, lead, backing } = latest;
  const previous = decodeRecord(Buffer.from(a.snapshot.recordAfter, 'base64')).assist;
  const balances = decodeMarket(Buffer.from(b.snapshot.marketAfter, 'base64'));
  ensure(
    latest.mint === b.mint &&
      latest.owner === b.actor &&
      result.buyer === b.actor &&
      result.helper === a.actor &&
      backing.player === a.actor &&
      lead.player === b.actor &&
      previous.points === result.assistance &&
      previous.notes.every((n, i) => backing.notes[i] === n) &&
      result.price === second.sale.quote.total &&
      result.reward === second.sale.quote.helper &&
      balances.authority === operator &&
      balances.members.reduce((n, row) => n + row.balance, 0) === balances.deposits,
    'Inconsistent duet, purchase or market balances.',
  );
  ensure(
    token?.owner.equals(TOKEN_PROGRAM_ID) && escrow?.owner.equals(TOKEN_PROGRAM_ID),
    'Invalid token owner.',
  );
  const mintState = MintLayout.decode(token.data),
    unit = AccountLayout.decode(escrow.data);
  ensure(
    !mintState.mintAuthorityOption &&
      !mintState.freezeAuthorityOption &&
      mintState.supply === 1n &&
      mintState.decimals === 0 &&
      unit.mint.equals(mint) &&
      unit.owner.equals(address) &&
      unit.amount === 1n,
    'Invalid token or custody.',
  );
  // Compare every linked commit with the base RPC. Their order matters,
  // and a locally valid transaction cannot stand in for a published one.
  let lower = Math.max(record.slot, market.slot);
  let committed;
  for (const step of [press, pass, sale].filter(Boolean)) {
    const settlement = step.payload.settlement?.observedBase;
    ensure(settlement?.signature && settlement.slot > lower, 'Missing or out-of-order base commit.');
    committed = await settlementAt(rpc, settlement.signature);
    ensure(
      committed && committed.slot === settlement.slot && committed.bytes === settlement.bytes,
      'No identical successful base commit at the specified slot.',
    );
    checkSettlement(committed, [b.market, b.record], validator);
    lower = committed.slot;
  }
  const { bytes, ...published } = committed;
  return {
    cluster,
    operator,
    validator,
    program: id(PROGRAM),
    deploymentSlot: live.slot,
    binary: live.binary,
    mint: id(mint),
    market,
    record,
    settlement: published,
    ...(continuation
      ? {
          resale: {
            base: continuation.base.length,
            er: continuation.rollup.length,
            commit: continuation.base.at(-1).signature,
            report: continuation.report,
          },
        }
      : {}),
    buyer: latest.owner,
    inputs: first.notes + second.notes,
    lead: lead.points,
    reply: backing.points,
    paid: result.price,
    reward: result.reward,
    seller: second.sale.quote.seller,
  };
}
