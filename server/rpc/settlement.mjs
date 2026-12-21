import { validSignature } from '../storage.mjs';
import { decodeSettlement } from '../../shared/settlement.js';
import { readRpc } from './read.mjs';

const requireMatch = (value) => {
  if (!value) throw Error('Invalid MagicBlock base commit.');
};
export function checkSettlement(row, addresses, validator, release = false) {
  const { signatures, messageBytes } = decodeSettlement(row, addresses, validator, release);
  for (const [address, signature] of Object.entries(signatures))
    requireMatch(signature && validSignature(address, messageBytes, signature));
  return true;
}
export async function settlementAt(rpc, signature) {
  // web3.js v1 doesn't decode v1. Ask for base64 and use Solana Kit above.
  const response = await readRpc(rpc.rpcEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'getTransaction',
      params: [
        signature,
        { encoding: 'base64', commitment: 'confirmed', maxSupportedTransactionVersion: 1 },
      ],
    }),
  });
  if (!response.ok) throw Error('Base transaction lookup failed (' + response.status + ').');
  const { result, error } = await response.json();
  if (error) throw Error('Base commit lookup failed. ' + error.message);
  if (!result) return null;
  const { slot, transaction, version, meta } = result;
  requireMatch(meta && !meta.err && Array.isArray(transaction) && transaction[1] === 'base64');
  return { slot, signature, version: version ?? 'legacy', bytes: transaction[0] };
}
