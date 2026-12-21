import { Keypair } from '@solana/web3.js';
import { writeFile } from 'node:fs/promises';
import { collectEdition } from '../../web/edition.js';
import { verifyReceipt } from '../../server/verify.mjs';
import { RpcRuntime } from '../../server/rpc/runtime.mjs';
import { exercise } from './exercise.mjs';
import { rehearsal } from './rehearse.mjs';
const { stack, deployment } = await rehearsal();
try {
  console.log(
    'Local loader v3 deployment · ' + deployment.bytes + ' bytes · slot ' + deployment.slot,
  );
  const runtime = new RpcRuntime(stack, Keypair.generate());
  await runtime.boot();
  const proof = await exercise({
    runtime,
    report: console.log,
    afterCheck: async (shop, record) => {
      const copy = await collectEdition(
        { state: shop.state(), receipt: (id) => shop.storage.receipt(id) },
        record,
      );
      for (const receipt of copy.receipts) verifyReceipt(receipt, shop.authority);
      if (process.env.BTA_SAMPLE_FILE)
        await writeFile(process.env.BTA_SAMPLE_FILE, JSON.stringify(copy) + '\n', { flag: 'wx' });
    },
  });
  console.log(JSON.stringify(proof, null, 2));
  console.log('Local validators only. No public Explorer link.');
} finally {
  await stack.stop();
}
