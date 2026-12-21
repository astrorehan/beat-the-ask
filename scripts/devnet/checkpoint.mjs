import { appendFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RpcTransport } from '../../server/rpc/runtime.mjs';
import { Storage } from '../../server/storage.mjs';
import { BASE } from '../../server/runtime.mjs';
import { dir } from './target.mjs';

// A public run can outlive a failed network request. Keep the confirmed,
// signed transaction bytes for diagnosis without ever logging a private key.
export class ProofTransport extends RpcTransport {
  journal = join(dir, 'confirmed-' + Date.now() + '.jsonl');
  async submit(layer, tx, label) {
    const receipt = await super.submit(layer, tx, label);
    appendFileSync(this.journal, JSON.stringify(receipt) + '\n', { mode: 0o600 });
    if (layer === BASE) console.log(label, receipt.signature);
    return receipt;
  }
}
// Checkpoint public receipts as soon as the corresponding commit arrives,
// even if another RPC later times out before the complete sale is saved.
export class ProofStorage extends Storage {
  issue(details) {
    const id = super.issue(details);
    writeFileSync(join(dir, 'receipt-' + id + '.json'), JSON.stringify(this.receipt(id)), {
      flag: 'wx',
      mode: 0o600,
    });
    return id;
  }
}
