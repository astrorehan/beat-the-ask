import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PublicKey } from '@solana/web3.js';
import { BINARY, BINARY_HASH, DEVNET_BINARY } from '../../server/runtime.mjs';
import { PROGRAM } from '../../server/instructions.mjs';
import { ensure } from './target.mjs';

// UpgradeableLoaderState::{Program,ProgramData}. The implementation
// bytes and capacity are different: any reserved tail must be zero.
export const loader = new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111');
export const metadata = Object.freeze({ program: 36, data: 45, buffer: 37 });
// The existing local examples are signed over v0. Public devnet now
// accepts v3 for deployment. Match against the target, never either image.
export const localBuild = { path: BINARY, image: readFileSync(BINARY), hash: BINARY_HASH };
export const devnetBuild = {
  path: DEVNET_BINARY,
  image: readFileSync(DEVNET_BINARY),
};
ensure(devnetBuild.image.readUInt32LE(48) === 3, 'Expected a devnet sBPF v3 program.');
devnetBuild.hash = createHash('sha256').update(devnetBuild.image).digest('hex');
export const [programData] = PublicKey.findProgramAddressSync([PROGRAM.toBuffer()], loader);
export function compareBinary(program, body, build) {
  const { image } = build;
  ensure(
    program?.owner.equals(loader) &&
      program.executable &&
      program.data.length === metadata.program &&
      program.data.readUInt32LE(0) === 2 &&
      program.data.subarray(4).equals(programData.toBuffer()),
    'Expected an executable loader-v3 program with the correct ProgramData PDA.',
  );
  ensure(
    body?.owner.equals(loader) &&
      !body.executable &&
      body.data.length >= metadata.data + image.length &&
      body.data.readUInt32LE(0) === 3 &&
      body.data[12] <= 1,
    'Invalid loader-v3 ProgramData account.',
  );
  const binary = body.data.subarray(metadata.data);
  ensure(
    binary.subarray(0, image.length).equals(image) &&
      binary.subarray(image.length).every((v) => v === 0),
    'The deployed program bytes do not match this SBF build.',
  );
  return {
    program: PROGRAM.toBase58(),
    programData: programData.toBase58(),
    slot: Number(body.data.readBigUInt64LE(4)),
    binary: build.hash,
    bytes: image.length,
    authority: body.data[12] === 0 ? null : new PublicKey(body.data.subarray(13, 45)).toBase58(),
  };
}
export async function deployed(connection, build) {
  const [program, body] = await connection.getMultipleAccountsInfo(
    [PROGRAM, programData],
    'confirmed',
  );
  if (!program && !body) return null;
  return compareBinary(program, body, build);
}
export async function loaderRent(connection, { image }) {
  const sizes = [metadata.program, image.length + metadata.data, image.length + metadata.buffer];
  const [program, data, buffer] = await Promise.all(
    sizes.map((size) => connection.getMinimumBalanceForRentExemption(size)),
  );
  ensure(
    [program, data, buffer].every((x) => Number.isSafeInteger(x) && x > 0),
    'Unable to calculate deployment rent from this RPC.',
  );
  return { program, data, buffer, programAndData: program + data };
}
