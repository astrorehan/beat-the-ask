// Verify the received bytes locally before rendering a receipt. The server
// can additionally re-run the program. Independent verification is possible
// by downloading the sealed envelope and running the CLI offline.
import { ed25519 } from '@noble/curves/ed25519';
import bs58 from 'bs58';
import {
  addressBytes,
  checkMemo,
  readMessage,
  from64,
  recordAddress,
  tag,
} from '../shared/consent.js';
import { encodeSorted } from '../shared/canonical.js';
import {
  BEAT,
  COUNT_IN,
  PROGRAM_ID,
  KEYS,
  tapIntent,
  encodeStrike,
  pointsOf,
  review,
} from '../shared/rules.js';
import { decodeRecord } from '../shared/accounts.js';
import { payment } from './sale.js';
import { decodeSettlement, delegation } from '../shared/settlement.js';
import { samples } from '../shared/samples.js';

function expect(ok) {
  if (!ok)
    throw Error(
      'Receipt verification failed. The signature or transaction does not match this store.',
    );
}
const prefix = Uint8Array.from([1, 0, 48, 0, 255, 255, 16, 0, 255, 255, 112, 0, 92, 0, 255, 255]);
const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
const dataView = (d) => new DataView(d.buffer, d.byteOffset, d.byteLength);
const msFrom = (d) => Number(dataView(d).getBigUint64(12, true));
function playInstruction(ix, p, action, length) {
  expect(
    ix?.program === PROGRAM_ID && ix.data.length === length && same(ix.data.slice(0, 8), tag(action)),
  );
  expect(same(ix.accounts, [p.operator, p.actor, p.market, p.record]));
  return ix.data;
}
function verifier() {
  const keys = new Map();
  let checks = 0;
  async function verify(key, data, signature) {
    checks++;
    const bytes = addressBytes(key);
    expect(signature.length === 64);
    // Prefer the native verifier. The fallback works in older browsers and
    // on a local HTTP connection without a secure WebCrypto context.
    if (globalThis.crypto?.subtle) {
      let valid;
      try {
        if (!keys.has(key))
          keys.set(key, crypto.subtle.importKey('raw', bytes, 'Ed25519', false, ['verify']));
        valid = await crypto.subtle.verify('Ed25519', await keys.get(key), signature, data);
      } catch {
        /* no native Ed25519 */
      }
      if (valid !== undefined) {
        expect(valid);
        return;
      }
    }
    expect(ed25519.verify(signature, data, bytes, { zip215: false }));
  }
  return { verify, count: () => checks };
}

export async function checkReceipt(envelope, state, id) {
  const { signature, ...body } = envelope;
  const { issuer, payload: p, program, domain } = body;
  expect(
    domain === 'bta.receipt.v1' &&
      program === PROGRAM_ID &&
      issuer === state.operator &&
      id === signature,
  );
  expect(
    p.operator === issuer &&
      p.binarySha256 === state.binary &&
      p.market === state.market &&
      p.cluster === state.cluster,
  );
  if (p.mint) expect(recordAddress(p.mint) === p.record);
  const guard = verifier();
  await guard.verify(issuer, new TextEncoder().encode(encodeSorted(body)), bs58.decode(signature));
  const seen = new Set(),
    notes = new Map();
  const tasks = [];
  // Recover scores from the signed player intents and the co-signed
  // reception times. A local operator's clock is still a trust boundary.
  const before = p.start ? decodeRecord(from64(p.snapshot.recordBefore)) : null;
  const run = before?.run;
  const reconstructed = Array(32).fill(0);
  let sale, validator;
  let baseCommits = 0;
  let attempts = 0;
  function transaction(tx, label, member = false) {
    expect(tx.label === label && tx.cluster === state.cluster && !seen.has(tx.signature));
    seen.add(tx.signature);
    const serialized = from64(tx.bytes);
    const count = serialized[0],
      offset = 1 + count * 64;
    expect(serialized.length <= 1232 && count >= 1 && count <= 4 && serialized.length > offset);
    const message = serialized.slice(offset);
    const { instructions, signers } = readMessage(message);
    expect(
      count === signers.length && signers[0] === issuer && (!member || signers.includes(p.actor)),
    );
    expect(bs58.encode(serialized.slice(1, 65)) === tx.signature);
    checkMemo(instructions.pop(), label);
    for (const [i, key] of signers.entries()) {
      tasks.push(guard.verify(key, message, serialized.slice(1 + i * 64, 65 + i * 64)));
    }
    if (label === 'delegate-market' || label === 'delegate-record') {
      const ix = instructions[0],
        record = label === 'delegate-record';
      expect(
        instructions.length === 1 &&
          ix.program === PROGRAM_ID &&
          tx.target === 'base' &&
          same(ix.data, tag(record ? 'delegate_record' : 'delegate_market')) &&
          ix.accounts[0] === issuer &&
          ix.accounts.at(-5) === (record ? p.record : p.market) &&
          ix.accounts.at(-3) === delegation,
      );
      if (!record) validator = ix.accounts.at(-1);
      expect(validator && validator === ix.accounts.at(-1));
      if (p.cluster === 'local-rpc')
        expect(validator === 'mAGicPQYBMvcYveUZA5F5UNNwyHvfYh5xkLS2Fr1mev');
      if (p.cluster === 'devnet') expect(validator === samples.devnet.validator);
    }
    if (label.startsWith('save-') || label.startsWith('release-')) {
      const [kind, scope] = label.split('-');
      const ix = instructions[0],
        addresses =
          scope === 'market' ? [p.market] : scope === 'record' ? [p.record] : [p.market, p.record];
      expect(
        instructions.length === 1 &&
          ix.program === PROGRAM_ID &&
          ix.accounts[0] === issuer &&
          same(ix.accounts.slice(1, -2), addresses) &&
          tx.target === 'ephemeral' &&
          same(ix.data, Uint8Array.of(...tag('save_' + scope), Number(kind === 'release'))),
      );
      if (p.cluster === 'local-rpc' || p.cluster === 'devnet') {
        const { signatures, messageBytes } = decodeSettlement(
          tx.observedBase,
          addresses,
          validator,
          kind === 'release',
        );
        for (const [signer, sig] of Object.entries(signatures))
          tasks.push(guard.verify(signer, messageBytes, sig));
        baseCommits++;
      }
    }
    if (label === 'start') {
      expect(instructions.length === 1 && run.player === p.actor && before.mint === p.mint);
      const args = playInstruction(instructions[0], p, label, 22);
      expect(dataView(args).getUint32(8, true) + 1 === before.revision);
      expect(
        msFrom(args) + COUNT_IN === run.startsAt &&
          dataView(args).getUint16(20, true) === run.lagMs &&
          run.lagMs <= 135,
      );
    }
    if (label === 'buy') {
      expect(instructions.length === 1 && tx.target === 'ephemeral');
      sale = payment(p, playInstruction(instructions[0], p, label, 25));
    }
    if (label === 'tap') {
      const [precompile, tap] = instructions;
      expect(
        tx.target === 'ephemeral' &&
          instructions.length === 2 &&
          precompile.program === 'Ed25519SigVerify111111111111111111111111111' &&
          tap.program === PROGRAM_ID,
      );
      const d = precompile.data;
      expect(
        d.length === 204 &&
          same(d.slice(0, 16), prefix) &&
          same(d.slice(16, 48), addressBytes(p.actor)),
      );
      const bytes = d.slice(112);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
      const revision = view.getUint32(78, true),
        start = Number(view.getBigUint64(82, true));
      const index = bytes[90],
        lane = bytes[91];
      expect(index < 32 && lane < 4 && !notes.has(index) && tap.accounts[2] === p.record);
      expect(revision === before.revision && start === run.startsAt);
      expect(
        same(tap.accounts, [
          p.operator,
          p.market,
          p.record,
          'Sysvar1nstructions1111111111111111111111111',
        ]),
      );
      expect(tap.data.length === 22 && same(tap.data.slice(0, 8), tag('tap')));
      expect(
        dataView(tap.data).getUint32(8, true) === revision &&
          tap.data[20] === index &&
          tap.data[21] === lane,
      );
      const delta = msFrom(tap.data) - run.lagMs - start - BEAT * index;
      expect(Math.abs(delta) < BEAT / 2);
      reconstructed[index] = encodeStrike(delta, lane === before.lanes[index]);
      attempts = (attempts | (1 << index)) >>> 0;
      notes.set(index, {
        beat: index + 1,
        lane: KEYS[lane],
        offset: delta,
        points: pointsOf(reconstructed[index]),
        // Bind evidence to the beat encoded in the verified intent. Receipt
        // order can differ from beat order, and misses can still be signed.
        proof: {
          transaction: tx.signature,
          guestSignature: bs58.encode(d.slice(48, 112)),
          slot: tx.slot,
          rpcMs: tx.rpcMs,
        },
      });
      expect(
        same(
          bytes,
          tapIntent(addressBytes(PROGRAM_ID), addressBytes(p.record), revision, start, index, lane),
        ),
      );
      tasks.push(guard.verify(p.actor, bytes, d.slice(48, 112)));
    }
  }
  try {
    transaction(p.marketDelegation, 'delegate-market');
    if (p.mint) {
      transaction(p.preparation, 'prepare');
      transaction(p.recordDelegation, 'delegate-record');
    }
    if (p.start) {
      transaction(p.start, 'start', true);
      expect(Array.isArray(p.taps) && p.taps.length <= 32);
      for (const tap of p.taps) transaction(tap, 'tap');
      expect(
        attempts === run.attempted &&
          same(reconstructed, run.notes) &&
          review(reconstructed).points === run.points,
      );
    }
    transaction(p.transaction, p.action, true);
    if (p.settlement) transaction(p.settlement, p.settlement.label);
    if (p.release) transaction(p.release, p.release.label);
    await Promise.all(tasks);
  } catch (e) {
    await Promise.allSettled(tasks);
    throw e;
  }
  const beats = [...notes.values()].sort((a, b) => a.beat - b.beat);
  return {
    transactions: seen.size,
    signatures: guard.count(),
    notes: notes.size,
    sale,
    baseCommits,
    beats,
  };
}
