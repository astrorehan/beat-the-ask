// The public Solana RPC can rate-limit Agave's parallel program upload.
// Resume the project's own partial buffer with paced, idempotent writes.
// Agave still verifies the image and performs the initial deployment.
import { Transaction, TransactionInstruction } from '@solana/web3.js';
import { setTimeout as delay } from 'node:timers/promises';
import bs58 from 'bs58';
import { loader, metadata } from './binary.mjs';
import { ensure, base } from './target.mjs';

// The pinned CLI's legacy format uses 999-byte loader-v3 Write chunks.
const chunk = 999;
export function missingWrites(account, buffer, authority, image) {
  ensure(
    account?.owner.equals(loader) &&
      !account.executable &&
      account.data.length === image.length + metadata.buffer &&
      account.data.readUInt32LE(0) === 1 &&
      account.data[4] === 1 &&
      account.data.subarray(5, metadata.buffer).equals(authority.toBuffer()),
    'Unexpected deployment buffer or authority.',
  );
  const current = account.data.subarray(metadata.buffer);
  const writes = [];
  for (let offset = 0; offset < image.length; offset += chunk) {
    const part = image.subarray(offset, offset + chunk);
    const prior = current.subarray(offset, offset + part.length);
    if (prior.equals(part)) continue;
    ensure(
      prior.every((n, i) => !n || n === part[i]),
      'Buffer contains a different program.',
    );
    const data = Buffer.alloc(16 + part.length);
    data.writeUInt32LE(1); // UpgradeableLoaderInstruction::Write
    data.writeUInt32LE(offset, 4);
    data.writeBigUInt64LE(BigInt(part.length), 8);
    part.copy(data, 16);
    writes.push(
      new TransactionInstruction({
        programId: loader,
        keys: [
          { pubkey: buffer, isSigner: false, isWritable: true },
          { pubkey: authority, isSigner: true, isWritable: false },
        ],
        data,
      }),
    );
  }
  return writes;
}

export async function resumeBuffer(connection, buffer, payer, image) {
  ensure(
    connection.rpcEndpoint === base && process.argv.includes('--broadcast-devnet'),
    'Only the explicit devnet command can resume a deployment.',
  );
  const read = async () =>
    missingWrites(
      await connection.getAccountInfo(buffer, 'confirmed'),
      buffer,
      payer.publicKey,
      image,
    );
  let pending = await read();
  for (let pass = 0; pass < 4 && pending.length; pass++) {
    const total = pending.length;
    console.log('Resuming ' + total + ' deployment writes on devnet.');
    for (let start = 0; start < total; start += 10) {
      const group = pending.slice(start, start + 10);
      const { blockhash } = await connection.getLatestBlockhash('confirmed');
      const sent = [];
      for (const ix of group) {
        const tx = new Transaction({ feePayer: payer.publicKey, recentBlockhash: blockhash }).add(ix);
        tx.sign(payer);
        const bytes = tx.serialize();
        let signature;
        for (let attempt = 0; !signature; attempt++) {
          try {
            signature = await connection.sendRawTransaction(bytes, {
              maxRetries: 2,
              preflightCommitment: 'confirmed',
            });
          } catch (error) {
            if (!error.message.startsWith('429 ') || attempt >= 2) throw error;
            console.log('Devnet RPC requested a pause. Retrying the same signed write.');
            await delay(12_000);
          }
        }
        ensure(signature === bs58.encode(tx.signature), 'Unexpected buffer write signature.');
        sent.push(signature);
        await delay(1050);
      }
      const { value } = await connection.getSignatureStatuses(sent);
      ensure(
        value.every((row) => !row?.err),
        'A program buffer write was rejected.',
      );
      console.log('Buffer writes sent ' + (start + sent.length) + '/' + total);
    }
    await delay(2500);
    pending = await read();
  }
  ensure(
    !pending.length,
    'Some program bytes were not confirmed. Inspect the buffer before resuming.',
  );
}
