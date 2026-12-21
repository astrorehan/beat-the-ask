// The only public target in the maintainer tools. No browser request can
// select an RPC, request a deployment or read a signing file.
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { existsSync, mkdirSync, readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { DELEGATION_PROGRAM_ID } from '@magicblock-labs/ephemeral-rollups-sdk';
import { PROGRAM, MAGICBLOCK_ASIA } from '../../server/instructions.mjs';
import { readRpc } from '../../server/rpc/read.mjs';

export const base = 'https://api.devnet.solana.com';
export const rollup = 'https://devnet-as.magicblock.app';
export const genesis = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
export const validator = MAGICBLOCK_ASIA.toBase58();
const area = fileURLToPath(new URL('../../.local/beat-the-ask/', import.meta.url));
export const programFile = join(area, 'program-keypair.json');
export const dir = join(area, 'devnet');
export const authorityFile = join(dir, 'operator-keypair.json');
export const identityFile = join(dir, 'operator.pub');
export const bufferFile = join(dir, 'loader-buffer-keypair.json');
export const target = Object.freeze({ base, rollup, validator });
export const link = (url, commitment = 'confirmed') =>
  new Connection(url, {
    commitment,
    disableRetryOnRateLimit: true,
    fetch: (url, init) =>
      url === base && /^get[A-Z]/.test(JSON.parse(init.body).method)
        ? readRpc(url, init)
        : fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000) }),
  });

export function ensure(ok, message) {
  if (!ok) throw Error(message);
}
export function keyAt(file, expected) {
  const info = lstatSync(file);
  ensure(info.isFile() && (info.mode & 0o077) === 0, 'Expected a private, regular test key file.');
  const bytes = JSON.parse(readFileSync(file, 'utf8'));
  ensure(
    Array.isArray(bytes) &&
      bytes.length === 64 &&
      bytes.every((n) => Number.isInteger(n) && n >= 0 && n < 256),
    'Expected a Solana test key file.',
  );
  const pair = Keypair.fromSecretKey(Uint8Array.from(bytes));
  ensure(!expected || pair.publicKey.equals(new PublicKey(expected)), 'Unexpected devnet signer.');
  return pair;
}
export function makeSigner(file) {
  if (!existsSync(file)) {
    const k = Keypair.generate();
    writeFileSync(file, JSON.stringify([...k.secretKey]), { flag: 'wx', mode: 0o600 });
  }
  return keyAt(file);
}
export function publicIdentity() {
  if (!existsSync(identityFile)) return null;
  return new PublicKey(readFileSync(identityFile, 'utf8').trim());
}
export function dedicatedWallet() {
  const identity = publicIdentity();
  ensure(
    identity && existsSync(authorityFile),
    'Initialize the isolated project wallet with npm run devnet:key first.',
  );
  return keyAt(authorityFile, identity);
}
export function createDedicatedWallet() {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const existing = publicIdentity();
  if (existing) return dedicatedWallet();
  const wallet = makeSigner(authorityFile);
  ensure(!wallet.publicKey.equals(PROGRAM), 'Test wallet and program signer must differ.');
  writeFileSync(identityFile, wallet.publicKey.toBase58() + '\n', { flag: 'wx', mode: 0o600 });
  return wallet;
}
async function identity(url) {
  const response = await fetch(url, {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getIdentity', params: [] }),
  });
  ensure(response.ok, 'The MagicBlock devnet identity endpoint is unavailable.');
  return (await response.json()).result?.identity;
}

export function guardDevnet({ hash, erKey, delegation }) {
  ensure(hash === genesis, 'Not Solana devnet. Aborting.');
  ensure(erKey === validator, 'Unexpected MagicBlock Asia signer. Aborting.');
  ensure(delegation?.executable, 'MagicBlock delegation program unavailable.');
}
export async function checkedDevnet() {
  const solana = link(base),
    er = link(rollup, 'processed');
  const [hash, erKey, delegation] = await Promise.all([
    solana.getGenesisHash(),
    identity(rollup),
    solana.getAccountInfo(DELEGATION_PROGRAM_ID, { dataSlice: { offset: 0, length: 0 } }),
  ]);
  guardDevnet({ hash, erKey, delegation });
  return { solana, er };
}
