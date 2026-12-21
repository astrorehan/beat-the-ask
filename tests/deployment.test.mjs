import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, Transaction } from '@solana/web3.js';
import { hash } from '../server/codec.mjs';
import {
  loader,
  metadata,
  programData,
  compareBinary,
  localBuild,
  devnetBuild,
} from '../scripts/devnet/binary.mjs';
import { guardDevnet, validator, genesis } from '../scripts/devnet/target.mjs';
import { missingWrites } from '../scripts/devnet/buffer.mjs';
import { readRpc } from '../server/rpc/read.mjs';

test('only transaction lookups can back off on a throttled public RPC, never writes', async () => {
  const waits = [];
  let attempts = 0;
  const run = (method) =>
    readRpc(
      'https://rpc.invalid',
      { body: JSON.stringify({ method }) },
      {
        request: async (_url, init) => {
          assert.equal(init.redirect, 'error');
          attempts++;
          return attempts === 1
            ? new Response('busy', { status: 429, headers: { 'Retry-After': '7' } })
            : new Response('found');
        },
        wait: async (ms) => waits.push(ms),
      },
    );
  await assert.rejects(run('sendTransaction'), /Only RPC reads/);
  assert.equal(attempts, 0);
  const answer = await run('getTransaction');
  assert.equal(await answer.text(), 'found');
  assert.deepEqual(waits, [7000]);
  assert.equal(attempts, 2);
});

test('deployment requires devnet genesis, the pinned ER identity and an executable delegation program', () => {
  const right = { hash: genesis, erKey: validator, delegation: { executable: true } };
  assert.doesNotThrow(() => guardDevnet(right));
  for (const wrong of [
    { hash: 'other' },
    { erKey: 'other' },
    { delegation: null },
    { delegation: { executable: false } },
  ])
    assert.throws(() => guardDevnet({ ...right, ...wrong }));
});

test('an incomplete devnet upload resumes only missing bytes of the authorized buffer', () => {
  const buffer = Keypair.generate().publicKey;
  const authority = Keypair.generate().publicKey;
  const { image } = devnetBuild;
  const account = {
    owner: loader,
    executable: false,
    data: Buffer.alloc(metadata.buffer + image.length),
  };
  account.data.writeUInt32LE(1);
  account.data[4] = 1;
  authority.toBuffer().copy(account.data, 5);
  const missing = () => missingWrites(account, buffer, authority, image);
  const writes = missing();
  assert.equal(writes.length, Math.ceil(image.length / 999));
  for (const [index, ix] of writes.entries()) {
    assert.ok(ix.programId.equals(loader));
    assert.deepEqual(ix.keys, [
      { pubkey: buffer, isWritable: true, isSigner: false },
      { pubkey: authority, isWritable: false, isSigner: true },
    ]);
    assert.equal(ix.data.readUInt32LE(0), 1);
    const offset = ix.data.readUInt32LE(4);
    assert.equal(offset, index * 999);
    assert.equal(ix.data.readBigUInt64LE(8), BigInt(ix.data.length - 16));
    ix.data.copy(account.data, metadata.buffer + offset, 16);
    if (index === 1) assert.equal(missing().length, writes.length - 2);
  }
  const sample = new Transaction({ feePayer: authority, recentBlockhash: buffer.toBase58() }).add(
    writes[0],
  );
  assert.ok(sample.serialize({ requireAllSignatures: false }).length <= 1232);
  assert.equal(missing().length, 0);
  assert.throws(() => missingWrites(account, buffer, buffer, image), /authority/);
  account.data[metadata.buffer + 10] = 255;
  assert.throws(missing, /different program/);
  account.data.writeUInt32LE(3);
  assert.throws(missing, /authority/);
});

for (const build of [localBuild, devnetBuild])
  test(
    'loader checks the ' +
      (build === localBuild ? 'local' : 'devnet') +
      ' binary, PDA binding, authority and padding',
    () => {
      const { image } = build;
      const other = build === localBuild ? devnetBuild : localBuild;
      assert.equal(image.readUInt32LE(48), build === localBuild ? 0 : 3);
      const op = Keypair.generate().publicKey;
      const program = { executable: true, owner: loader, data: Buffer.alloc(metadata.program) };
      const account = {
        executable: false,
        owner: loader,
        data: Buffer.alloc(metadata.data + image.length + 2048),
      };
      program.data.writeUInt32LE(2);
      programData.toBuffer().copy(program.data, 4);
      account.data.writeUInt32LE(3);
      account.data.writeBigUInt64LE(479n, 4);
      account.data[12] = 1;
      op.toBuffer().copy(account.data, 13);
      image.copy(account.data, metadata.data);
      const ok = compareBinary(program, account, build);
      assert.throws(() => compareBinary(program, account, other));
      assert.equal(ok.binary, hash(image).toString('hex'));
      assert.equal(ok.authority, op.toBase58());
      assert.equal(ok.slot, 479);
      assert.throws(() => compareBinary({ ...program, executable: false }, account, build));
      for (const ix of [0, 1, 12, metadata.data + 109, account.data.length - 1]) {
        const data = Buffer.from(account.data);
        data[ix] ^= 2;
        assert.throws(() => compareBinary(program, { ...account, data }, build));
      }
      const data = Buffer.from(program.data);
      data[16] ^= 1;
      assert.throws(() => compareBinary({ ...program, data }, account, build));
    },
  );
