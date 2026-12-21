// A small, independent checker for the exact legacy Solana messages that the
// shop can ask a guest to sign. Keep node's transaction builder off the client.
import bs58 from 'bs58';
import { ed25519 } from '@noble/curves/ed25519';
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, concatBytes, utf8ToBytes as utf8 } from '@noble/hashes/utils';
import { PROGRAM_ID, GIFT } from './rules.js';
import { PINS } from './archives.js';

export const SPL = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const ATA = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';
export const SYSTEM = '11111111111111111111111111111111';
export const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
const decoder = new TextDecoder('utf-8', { fatal: true });
const byte = (n) => Uint8Array.of(n);
function check(condition) {
  if (!condition) throw Error('The transaction differs from your selection. Nothing was signed.');
}
export function addressBytes(value) {
  check(typeof value === 'string' && value.length <= 44);
  const b = bs58.decode(value);
  check(b.length === 32);
  return b;
}
export function deriveAddress(program, ...seeds) {
  const suffix = concatBytes(addressBytes(program), utf8('ProgramDerivedAddress'));
  const base = concatBytes(...seeds);
  for (let bump = 255; bump > 0; bump--) {
    const candidate = sha256(concatBytes(base, byte(bump), suffix));
    try {
      ed25519.ExtendedPoint.fromHex(candidate);
    } catch {
      return bs58.encode(candidate);
    }
  }
  throw Error('Unable to derive a program address.');
}
export const recordAddress = (mint) => deriveAddress(PROGRAM_ID, utf8('record'), addressBytes(mint));
export const tokenAddress = (owner, mint) =>
  deriveAddress(ATA, ...[owner, SPL, mint].map(addressBytes));
export const tag = (name) => sha256('global:' + name).slice(0, 8);
export const pack64 = (value) => {
  check(Number.isSafeInteger(value) && value >= 0);
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(value), true);
  return b;
};
const pack = (value, n = 4) => {
  check(Number.isInteger(value) && value >= 0 && value < 2 ** (8 * n));
  return pack64(value).slice(0, n);
};

export function from64(str) {
  check(typeof str === 'string' && str.length <= 8_000_000);
  return Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
}
export const to64 = (bytes) => btoa(String.fromCharCode(...bytes));

// Only compact-u16 lengths below 1232 are possible in our transactions.
export function readMessage(bytes) {
  check(bytes.length <= 1232);
  let offset = 0;
  function take(count) {
    check(offset + count <= bytes.length);
    const slice = bytes.subarray(offset, offset + count);
    offset += count;
    return slice;
  }
  const octet = () => take(1)[0];
  function length() {
    const lo = octet();
    if (lo < 128) return lo;
    const hi = octet();
    check(hi > 0 && hi < 10);
    return (lo & 127) + 128 * hi;
  }
  const signers = octet(),
    readSigned = octet(),
    readUnsigned = octet();
  const keys = Array.from({ length: length() }, () => bs58.encode(take(32)));
  check(
    signers > 0 && signers < 128 && readSigned < signers && readUnsigned + signers <= keys.length,
  );
  check(new Set(keys).size === keys.length);
  const writable = keys.filter((_, i) =>
    i < signers ? i < signers - readSigned : i < keys.length - readUnsigned,
  );
  const blockhash = bs58.encode(take(32));
  function account(index) {
    check(index < keys.length);
    return keys[index];
  }
  const instructions = Array.from({ length: length() }, () => {
    const program = account(octet());
    const accounts = Array.from(take(length()), account);
    return { program, accounts, data: take(length()) };
  });
  check(offset === bytes.length);
  return { signers: keys.slice(0, signers), keys, writable, blockhash, instructions };
}

function sameList(actual, expected) {
  check(actual.length === expected.length && actual.every((v, i) => v === expected[i]));
}
function sameSet(actual, expected) {
  sameList([...actual].sort(), [...new Set(expected)].sort());
}
export function checkMemo(memo, action) {
  check(memo?.program === MEMO && memo.accounts.length === 0);
  const [prefix, label, nonce, ...extras] = decoder.decode(memo.data).split(' ');
  check(prefix === 'BTA1' && label === action && extras.length === 0 && /^[a-f0-9]{20}$/.test(nonce));
}

// state is the last view accepted by the user and intent is captured before
// the HTTP request. Neither comes from the transaction proposal.
export function inspectProposal(state, intent, proposal) {
  const { actor, action, params: p, serial } = intent;
  const { operator, market, vault } = state;
  check(state.program === PROGRAM_ID && operator !== actor);
  check(market === deriveAddress(PROGRAM_ID, utf8('market'), addressBytes(operator)));
  check(vault === deriveAddress(PROGRAM_ID, utf8('vault'), addressBytes(market)));
  const bytes = from64(proposal.message);
  const { keys, signers, writable, instructions } = readMessage(bytes);
  sameList(signers, [operator, actor]);
  checkMemo(instructions.pop(), action);
  const usedKeys = [MEMO, operator],
    writes = [operator];
  const ix = (program, accounts, data, changes = []) => {
    const got = instructions.shift();
    check(
      got?.program === program &&
        got.data.length === data.length &&
        got.data.every((v, i) => v === data[i]),
    );
    sameList(got.accounts, accounts);
    usedKeys.push(program, ...accounts);
    writes.push(...changes);
  };
  const ephem = () => check(proposal.layer === 'ephemeral');
  const base = () => check(proposal.layer === 'base');
  if (action === 'join') {
    ephem();
    ix(PROGRAM_ID, [operator, actor, market], concatBytes(tag('join'), pack(GIFT)), [market]);
  } else if (action === 'withdraw' || action === 'deposit') {
    base();
    ix(
      PROGRAM_ID,
      [actor, market, vault, SYSTEM],
      concatBytes(tag('bank'), byte(+(action === 'withdraw')), pack(p.amount), pack(p.nonce)),
      [actor, market, vault],
    );
  } else {
    const { mint } = proposal;
    const address = recordAddress(mint);
    const press = action === 'press' || action === 'press_archive';
    if (!press) {
      const selected = state.records.find((r) => r.serial === serial);
      check(
        selected?.mint === mint && selected.address === address && selected.revision === p.revision,
      );
    }
    const createWallet = (owner) => {
      const account = tokenAddress(owner, mint);
      ix(ATA, [operator, account, owner, mint, SYSTEM, SPL], byte(1), [account]);
      return account;
    };
    if (action === 'sendToken') {
      base();
      const destination = createWallet(p.recipient),
        src = tokenAddress(actor, mint);
      ix(SPL, [src, mint, destination, actor], concatBytes(byte(12), pack64(1), byte(0)), [
        src,
        destination,
      ]);
    } else if (action === 'withdrawToken' || action === 'depositToken') {
      base();
      const withdraw = action === 'withdrawToken';
      const wallet = withdraw ? createWallet(actor) : tokenAddress(actor, mint);
      const custody = tokenAddress(address, mint);
      ix(
        PROGRAM_ID,
        [actor, mint, address, custody, wallet, SPL],
        concatBytes(tag('move_token'), byte(+withdraw), pack(p.revision)),
        [address, custody, wallet],
      );
    } else {
      ephem();
      const args = [tag(action)];
      if (press) {
        check(typeof p.title === 'string' && /^[A-Za-z0-9 .!?'-]{1,24}$/.test(p.title));
        const title = new Uint8Array(24);
        title.set(utf8(p.title));
        args.push(
          pack(p.asset, 1),
          pack(p.artwork, 1),
          pack(p.mix, 1),
          title,
          pack(p.ask),
          pack(p.minimum),
        );
        if (action === 'press_archive') {
          const recording = instructions[0]?.data.slice(44);
          check(recording?.length === 328 && Number.isInteger(p.index));
          const hash = sha256(concatBytes(utf8('bta.archive.v1'), byte(p.asset), recording));
          check(bytesToHex(hash) === PINS[p.index]);
          args.push(pack(p.index, 1), recording);
        }
      } else {
        args.push(pack(p.revision), pack64(proposal.ms));
        switch (action) {
          case 'list':
            args.push(pack(p.ask), pack(p.minimum));
            break;
          case 'gift':
            args.push(addressBytes(p.recipient));
            break;
          case 'start':
            check(proposal.lag <= 135);
            args.push(pack(proposal.lag, 2));
            break;
          case 'finish':
            check(p.mode <= 2);
            args.push(pack(p.mode, 1));
            break;
          case 'buy':
            check(typeof p.played === 'boolean');
            args.push(byte(+p.played), pack(p.expected));
            break;
          default:
            check(false);
        }
      }
      ix(PROGRAM_ID, [operator, actor, market, address], concatBytes(...args), [market, address]);
    }
  }
  sameSet(writable, writes);
  sameSet(keys, usedKeys);
  check(instructions.length === 0);
  return bytes;
}
