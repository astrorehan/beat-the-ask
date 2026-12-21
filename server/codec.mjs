import { createHash } from 'node:crypto';
import { PublicKey } from '@solana/web3.js';
export { decodeMarket, decodeRecord } from '../shared/accounts.js';

export class RuleError extends Error {
  constructor(message, code = 'Rule', status = 409) {
    super(message);
    this.name = 'RuleError';
    this.code = code;
    this.status = status;
  }
}

export const hash = (data) => createHash('sha256').update(data).digest();
export const discriminator = (name) => hash(name).subarray(0, 8);

export function key(value) {
  try {
    return value instanceof PublicKey ? value : new PublicKey(value);
  } catch {
    throw new RuleError('A valid Solana address is required.', 'Address', 400);
  }
}

export function uint(value, length) {
  if (!Number.isSafeInteger(value) || value < 0 || value >= 2 ** (8 * length))
    throw new RuleError('Number is outside the supported range.', 'Number', 400);
  const b = Buffer.alloc(length);
  if (length === 8) b.writeBigUInt64LE(BigInt(value));
  else b.writeUIntLE(value, 0, length);
  return b;
}
export const u8 = (n) => uint(n, 1);
export const u16 = (n) => uint(n, 2);
export const u32 = (n) => uint(n, 4);
export const u64 = (n) => uint(n, 8);
export function titleBytes(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9 .!?'-]{1,24}$/.test(value) || value.trim() !== value)
    throw new RuleError(
      'Use a title of 1 to 24 letters, numbers or simple punctuation.',
      'Title',
      400,
    );
  const b = Buffer.alloc(24);
  b.write(value, 'ascii');
  return b;
}

export function recordingBytes({ firstMs, intervals, prices }) {
  if (prices?.length !== 32 || intervals?.length !== 32)
    throw new RuleError('Missing archived quotes.');
  return Buffer.concat([u64(firstMs), ...intervals.map(u16), ...prices.map(u64)]);
}
