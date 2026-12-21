// Only a terminal invocation can initialize a room. Never reuse the published
// deployment authority, the original sale, or any guest signing material.
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SYSVAR_CLOCK_PUBKEY } from '@solana/web3.js';
import { Storage } from '../../server/storage.mjs';
import { BASE, ER } from '../../server/runtime.mjs';
import { Contract } from '../../server/instructions.mjs';
import { STOCK } from '../../server/ledger.mjs';
import { RpcShop } from '../../server/rpc/shop.mjs';
import { limitStage } from '../../server/rpc/stage.mjs';
import { GIFT } from '../../shared/rules.js';
import { ProofTransport } from './checkpoint.mjs';
import { deployed, devnetBuild } from './binary.mjs';
import { dir, makeSigner, keyAt, ensure, validator, checkedDevnet } from './target.mjs';

const area = join(dir, 'rooms');
export function newRoomKey() {
  const id = randomBytes(8).toString('hex');
  const root = join(area, id);
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const operator = makeSigner(join(root, 'room-keypair.json'));
  const pub = operator.publicKey.toBase58();
  writeFileSync(join(root, 'address.txt'), pub, { flag: 'wx', mode: 0o600 });
  return { id, pub };
}
export async function openStage(args) {
  const [mode, id] = args;
  if (mode === '--rehearse' && args.length === 1) {
    const { startStack } = await import('../localnet/stack.mjs');
    const stack = await startStack();
    try {
      const shop = limitStage(await RpcShop.open(stack, [STOCK[0]]));
      return { shop, close: () => stack.stop() };
    } catch (error) {
      await stack.stop();
      throw error;
    }
  }
  ensure(
    mode === '--broadcast-devnet' && args.length === 2 && /^[a-f0-9]{16}$/.test(id),
    'No broadcast. Choose --rehearse or pass --broadcast-devnet and a fresh room ID.',
  );
  const root = join(area, id);
  const { readFileSync } = await import('node:fs');
  const operator = keyAt(
    join(root, 'room-keypair.json'),
    readFileSync(join(root, 'address.txt'), 'utf8'),
  );
  const { solana, er } = await checkedDevnet();
  const active = await deployed(solana, devnetBuild);
  ensure(
    active && active.authority !== operator.publicKey.toBase58(),
    'Expected the pinned build and a separate room sponsor.',
  );
  const [balance, prior, clock] = await Promise.all([
    solana.getBalance(operator.publicKey),
    solana.getAccountInfo(new Contract(operator.publicKey).market),
    er.getAccountInfo(SYSVAR_CLOCK_PUBKEY),
  ]);
  ensure(
    !prior && balance >= 150_000_000 && balance <= 250_000_000,
    'Use a new room with 0.15–0.25 test SOL only.',
  );
  ensure(
    clock && Math.abs(Number(clock.data.readBigInt64LE(32)) - Math.floor(Date.now() / 1000)) <= 1,
    'Check validator time.',
  );
  const runtime = new ProofTransport(
    {
      connections: { [BASE]: solana, [ER]: er },
      validator,
      cluster: 'devnet',
      engine: 'Solana devnet + MagicBlock Asia',
      binary: active.binary,
    },
    operator,
  );
  runtime.journal = join(root, 'transactions.jsonl');
  await runtime.loadNetwork();
  class Receipts extends Storage {
    issue(details) {
      const signature = super.issue(details);
      writeFileSync(join(root, signature + '.json'), JSON.stringify(this.receipt(signature)), {
        flag: 'wx',
        mode: 0o600,
      });
      return signature;
    }
  }
  // No automatic retries of a partial initialization or a completed sale.
  writeFileSync(join(root, 'activated'), new Date().toISOString(), { flag: 'wx', mode: 0o600 });
  const shop = limitStage(
    await RpcShop.initialize(new Receipts(null, operator), runtime, [STOCK[0]], GIFT * 2 + 10000),
  );
  return { shop, code: randomBytes(24).toString('hex') };
}
