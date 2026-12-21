// One transaction builder for local MagicSVM, exported receipt checks and RPC.
import { readFileSync } from 'node:fs';
import {
  Ed25519Program,
  PublicKey,
  SYSVAR_INSTRUCTIONS_PUBKEY,
  SystemProgram,
  TransactionInstruction,
} from '@solana/web3.js';
import {
  TOKEN_PROGRAM_ID,
  MINT_SIZE,
  AuthorityType,
  createInitializeMint2Instruction,
  createMintToCheckedInstruction,
  createSetAuthorityInstruction,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
  createTransferCheckedInstruction,
} from '@solana/spl-token';
import {
  DELEGATION_PROGRAM_ID,
  MAGIC_PROGRAM_ID,
  MAGIC_CONTEXT_ID,
  delegateBufferPdaFromDelegatedAccountAndOwnerProgram,
  delegationRecordPdaFromDelegatedAccount,
  delegationMetadataPdaFromDelegatedAccount,
} from '@magicblock-labs/ephemeral-rollups-sdk';
import { GIFT, PROGRAM_ID, tapIntent } from '../shared/rules.js';
import {
  RuleError,
  key,
  discriminator,
  u8,
  u16,
  u32,
  u64,
  titleBytes,
  recordingBytes,
} from './codec.mjs';

export const PROGRAM = key(PROGRAM_ID);
export const ARCHIVES = JSON.parse(
  readFileSync(new URL('../assets/recordings.json', import.meta.url)),
);
export const ORACLE = key('PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd');
export const FEEDS = ['1', '2', '6'].map(
  (id) =>
    PublicKey.findProgramAddressSync(
      ['price_feed', 'pyth-lazer', id].map((s) => Buffer.from(s)),
      ORACLE,
    )[0],
);
export const MAGICBLOCK_ASIA = key('MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57');

export const pda = (label, address) =>
  PublicKey.findProgramAddressSync([Buffer.from(label), key(address).toBuffer()], PROGRAM)[0];
export const meta = (pubkey, isWritable = false, isSigner = false) => ({
  pubkey: key(pubkey),
  isWritable,
  isSigner,
});
const write = (k) => meta(k, true);
const signer = (k, writable = false) => meta(k, writable, true);
const system = meta(SystemProgram.programId);
const instruction = (name, keys, ...args) =>
  new TransactionInstruction({
    programId: PROGRAM,
    keys,
    data: Buffer.concat([discriminator('global:' + name), ...args]),
  });

// Repeated inputs use the same mint and custody addresses for an entire
// performance. Keep a bounded set of verified public derivations.
const addresses = new Map();
export function edition(mint) {
  mint = key(mint);
  const id = mint.toBase58();
  if (addresses.has(id)) return addresses.get(id);
  const address = pda('record', mint);
  const pair = Object.freeze({
    mint,
    address,
    custody: getAssociatedTokenAddressSync(mint, address, true),
  });
  if (addresses.size >= 256) addresses.delete(addresses.keys().next().value);
  addresses.set(id, pair);
  return pair;
}

export class Contract {
  constructor(authority) {
    this.authority = key(authority);
    this.market = pda('market', this.authority);
    this.vault = pda('vault', this.market);
  }
  initialize(funding) {
    return [
      instruction(
        'initialize',
        [signer(this.authority, true), write(this.market), write(this.vault), system],
        u32(funding),
      ),
    ];
  }
  audit(mint = null) {
    if (!mint)
      return [
        instruction('audit_market', [signer(this.authority), write(this.market), meta(this.vault)]),
      ];
    const { address, custody } = edition(mint);
    return [
      instruction('audit_record', [
        signer(this.authority),
        write(address),
        meta(mint),
        meta(custody),
      ]),
    ];
  }
  bank(player, withdraw, amount, nonce) {
    return [
      instruction(
        'bank',
        [signer(player, true), write(this.market), write(this.vault), system],
        u8(+withdraw),
        u32(amount),
        u32(nonce),
      ),
    ];
  }
  prepare(mintKey, rent) {
    const { mint, address, custody } = edition(mintKey);
    const payer = this.authority;
    return [
      SystemProgram.createAccount({
        fromPubkey: payer,
        newAccountPubkey: mint,
        lamports: rent,
        space: MINT_SIZE,
        programId: TOKEN_PROGRAM_ID,
      }),
      createInitializeMint2Instruction(mint, 0, payer, null),
      createAssociatedTokenAccountIdempotentInstruction(payer, custody, address, mint),
      createMintToCheckedInstruction(mint, custody, payer, 1n, 0),
      createSetAuthorityInstruction(mint, payer, AuthorityType.MintTokens, null),
      instruction('prepare', [
        signer(payer, true),
        meta(mint),
        meta(custody),
        write(address),
        system,
      ]),
    ];
  }
  moveToken(player, mintKey, withdraw, revision) {
    player = key(player);
    const { mint, address, custody } = edition(mintKey);
    const wallet = getAssociatedTokenAddressSync(mint, player);
    return [
      ...(withdraw
        ? [createAssociatedTokenAccountIdempotentInstruction(this.authority, wallet, player, mint)]
        : []),
      instruction(
        'move_token',
        [
          signer(player),
          meta(mint),
          write(address),
          write(custody),
          write(wallet),
          meta(TOKEN_PROGRAM_ID),
        ],
        u8(+withdraw),
        u32(revision),
      ),
    ];
  }
  sendToken(player, mintKey, recipient) {
    player = key(player);
    recipient = key(recipient);
    const mint = key(mintKey);
    const src = getAssociatedTokenAddressSync(mint, player);
    const dst = getAssociatedTokenAddressSync(mint, recipient);
    return [
      createAssociatedTokenAccountIdempotentInstruction(this.authority, dst, recipient, mint),
      createTransferCheckedInstruction(src, mint, dst, player, 1n, 0),
    ];
  }
  delegate(validator, mint = null) {
    const address = mint ? edition(mint).address : this.market;
    const keys = [
      signer(this.authority, true),
      ...(mint ? [meta(mint)] : []),
      write(delegateBufferPdaFromDelegatedAccountAndOwnerProgram(address, PROGRAM)),
      write(delegationRecordPdaFromDelegatedAccount(address)),
      write(delegationMetadataPdaFromDelegatedAccount(address)),
      write(address),
      meta(PROGRAM),
      meta(DELEGATION_PROGRAM_ID),
      system,
      meta(validator),
    ];
    return [instruction(mint ? 'delegate_record' : 'delegate_market', keys)];
  }
  save(kind, release, mint = null) {
    if (!['market', 'record', 'both'].includes(kind)) throw Error('Unknown checkpoint.');
    return [
      instruction(
        'save_' + kind,
        [
          signer(this.authority, true),
          ...(kind === 'record' ? [] : [write(this.market)]),
          ...(kind === 'market' ? [] : [write(edition(mint).address)]),
          meta(MAGIC_PROGRAM_ID),
          write(MAGIC_CONTEXT_ID),
        ],
        u8(+release),
      ),
    ];
  }
  join(player, amount = GIFT) {
    return [
      instruction('join', [signer(this.authority), signer(player), write(this.market)], u32(amount)),
    ];
  }
  sample() {
    return [
      instruction('sample', [
        signer(this.authority),
        write(this.market),
        ...FEEDS.map((pub) => meta(pub)),
      ]),
    ];
  }
  play(player, mint, name, params, ms) {
    const { address } = edition(mint);
    const keys = [signer(this.authority), signer(player), write(this.market), write(address)];
    if (name === 'press' || name === 'press_archive') {
      const { asset, artwork, mix, title, ask, minimum, index } = params;
      const args = [u8(asset), u8(artwork), u8(mix), titleBytes(title), u32(ask), u32(minimum)];
      if (name === 'press_archive') {
        const archived = ARCHIVES[index];
        if (!archived || archived.asset !== asset)
          throw new RuleError('No matching recording in the archive.');
        args.push(u8(index), recordingBytes(archived));
      }
      return [instruction(name, keys, ...args)];
    }
    const args = [u32(params.revision), u64(ms)];
    switch (name) {
      case 'list':
        args.push(u32(params.ask), u32(params.minimum));
        break;
      case 'gift':
        args.push(key(params.recipient).toBuffer());
        break;
      case 'start':
        args.push(u16(params.lag));
        break;
      case 'finish':
        args.push(u8(params.mode));
        break;
      case 'buy':
        args.push(u8(+params.played), u32(params.expected));
        break;
      default:
        throw new RuleError('Unknown record action.', 'Action', 400);
    }
    return [instruction(name, keys, ...args)];
  }
  tap(player, mint, params, ms, signature) {
    const { address } = edition(mint);
    const { revision, startsAt, index, lane } = params;
    const message = tapIntent(PROGRAM.toBytes(), address.toBytes(), revision, startsAt, index, lane);
    return [
      Ed25519Program.createInstructionWithPublicKey({
        publicKey: key(player).toBytes(),
        message,
        signature,
      }),
      instruction(
        'tap',
        [
          signer(this.authority),
          write(this.market),
          write(address),
          meta(SYSVAR_INSTRUCTIONS_PUBKEY),
        ],
        u32(revision),
        u64(ms),
        u8(index),
        u8(lane),
      ),
    ];
  }
}
