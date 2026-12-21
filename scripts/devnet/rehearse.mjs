import { join } from 'node:path';
import { Connection } from '@solana/web3.js';
import { startStack } from '../localnet/stack.mjs';
import { until } from '../../server/rpc/runtime.mjs';
import { deployFresh } from './loader.mjs';
import { makeSigner } from './target.mjs';

// Disposable identities and test balances. The maintainer's program signer
// is used only for an initial loader-v3 deployment to a loopback validator.
export async function rehearsal() {
  let deployment;
  const stack = await startStack({
    async install({ base, run, ws }) {
      const payerFile = join(run, 'temporary-payer.json');
      const bufferFile = join(run, 'temporary-buffer.json');
      const connection = new Connection(base, { commitment: 'confirmed', wsEndpoint: ws });
      const payer = makeSigner(payerFile);
      await connection.requestAirdrop(payer.publicKey, 5_000_000_000);
      await until(() => connection.getBalance(payer.publicKey), 'No local funding.');
      deployment = await deployFresh({ rpc: base, payerFile, bufferFile, working: run });
    },
  });
  return { stack, deployment };
}
