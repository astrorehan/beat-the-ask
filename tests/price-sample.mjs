import { FEEDS } from '../server/instructions.mjs';

// Fixture uses the account layout and price scale consumed by the program.
export function sample(ms, index) {
  const data = Buffer.alloc(144);
  data[40] = 1;
  FEEDS[index].toBuffer().copy(data, 41);
  data.writeBigInt64LE(6000000000n + BigInt((ms % 100000) + index), 73);
  data.writeBigInt64LE(BigInt(Math.floor(ms / 1000)), 93);
  data.writeBigUInt64LE(BigInt(ms), 133);
  return data;
}
