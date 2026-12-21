import { getTransactionDecoder } from '@solana/transactions';
import { getCompiledTransactionMessageDecoder } from '@solana/transaction-messages';
import { from64, to64 } from './consent.js';
import bs58 from 'bs58';

const decodeTx = getTransactionDecoder();
const decodeMessage = getCompiledTransactionMessageDecoder();
export const delegation = 'DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh';
const requireMatch = (value) => {
  if (!value) throw Error('Invalid MagicBlock base commit.');
};

// The validator can settle with Solana v1 even when the game's own
// instructions use legacy messages. Decode actual signed bytes, never
// infer a commit from the newest signature on an account alone.
export function decodeSettlement(row, addresses, validator, release = false) {
  requireMatch(
    Number.isSafeInteger(row?.slot) &&
      row.slot > 0 &&
      typeof row.bytes === 'string' &&
      row.bytes.length <= 5464,
  );
  const bytes = from64(row.bytes);
  requireMatch(bytes.length <= 4096 && to64(bytes) === row.bytes);
  const { messageBytes, signatures } = decodeTx.decode(bytes);
  const message = decodeMessage.decode(messageBytes);
  const version = message.version;
  const keys = message.staticAccounts;
  requireMatch(
    row.version === version &&
      signatures[validator] &&
      keys[0] &&
      keys.slice(0, message.header.numSignerAccounts).includes(validator) &&
      bs58.encode(signatures[keys[0]]) === row.signature,
  );
  requireMatch(Object.keys(signatures).length === message.header.numSignerAccounts);
  const instructions =
    version === 1
      ? message.instructionHeaders.map((header, i) => ({
          programAddressIndex: header.programAccountIndex,
          accountIndices: message.instructionPayloads[i].instructionAccountIndices,
          data: message.instructionPayloads[i].instructionData,
        }))
      : message.instructions;
  // magicblock-delegation-program-api 3.1.0. DLP accounts 0 and 1
  // identify the validator and the writable delegated account. Appearing
  // as an incidental account on a DLP transaction is insufficient.
  const committed = new Set(),
    released = new Set();
  for (const ix of instructions) {
    if (keys[ix.programAddressIndex] !== delegation || keys[ix.accountIndices?.[0]] !== validator)
      continue;
    const account = keys[ix.accountIndices[1]];
    if (!account || ix.data?.length < 8) continue;
    const data = new DataView(ix.data.buffer, ix.data.byteOffset, ix.data.byteLength);
    const kind = data.getBigUint64(0, true);
    if ((kind === 21n || kind === 22n) && data.byteLength >= 32 && data.getBigUint64(8, true) > 0n) {
      // CommitFinalize or CommitFinalizeFromBuffer, with a matching
      // allow_undelegation flag in CommitFinalizeArgs.
      if (data.getUint8(24) === Number(release)) committed.add(account);
    }
    if (kind === 3n) released.add(account);
  }
  requireMatch(
    addresses.length > 0 &&
      addresses.every((address) => committed.has(address) && released.has(address) === release),
  );
  return { signatures, messageBytes };
}
