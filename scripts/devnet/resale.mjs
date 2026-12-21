// A single continuation of the recorded two-player sale. The original
// deployment, player keys and mint are fixed. No web route calls this script.
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Keypair } from '@solana/web3.js';
import { AccountLayout, MintLayout, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { BASE, ER } from '../../server/runtime.mjs';
import { RpcShop } from '../../server/rpc/shop.mjs';
import { RpcRuntime } from '../../server/rpc/runtime.mjs';
import { privateSigner, Storage } from '../../server/storage.mjs';
import { edition as addresses, PROGRAM } from '../../server/instructions.mjs';
import { tokenAddress, inspectProposal, to64 } from '../../shared/consent.js';
import { devnetEdition, samples } from '../../shared/samples.js';
import { openEdition } from '../../web/edition.js';
import { checkReceipt } from '../../web/check-receipt.js';
import proof from '../../assets/devnet-proof.json' with { type: 'json' };
import { rehearsal } from './rehearse.mjs';
import { followToken, printCustody } from '../custody.mjs';
import { exercise } from './exercise.mjs';
import { checkedDevnet, dedicatedWallet, dir, keyAt, validator, ensure } from './target.mjs';
import { checkFinality, checkRollupHistory, confirmIntegration } from './evidence.mjs';
import { ProofStorage, ProofTransport } from './checkpoint.mjs';
import { deployed, devnetBuild } from './binary.mjs';

const destination = join(dir, 'devnet-ownership.json');
const intentFile = join(dir, 'devnet-resale-started.json');
const asId = (key) => key.toBase58();
const baseMint = '5YdgxT1yJQXmqJEHjMduQkAmdpiqZwUJEPdVRxNLRWTC';
function original({ cluster, operator, recording: { sale, press, pass } }) {
  return {
    format: 'bta.listening-copy.v1',
    source: { cluster, operator, market: sale.payload.market, binary: sale.payload.binarySha256 },
    links: {
      latest: sale.signature,
      lead: sale.signature,
      backing: pass.signature,
      press: press.signature,
    },
    receipts: [press, sale, pass],
  };
}

// Open only a settled, unlisted first sale. No cached balance, guest
// identity or market snapshot is used as the current chain state.
async function reopen(rt, storage, edition) {
  const checked = await openEdition(edition, asId(rt.authority));
  const { r } = checked;
  const { buyer, helper } = r.sale;
  const { p } = checked.verified.get(edition.links.latest);
  ensure(
    r.trades === 1 &&
      r.owner === buyer &&
      !r.external &&
      !r.ask &&
      r.sale.price > 0 &&
      r.backing.player === helper &&
      r.lead.player === buyer,
    'Expected the first, escrowed duet.',
  );
  const shop = new RpcShop({ runtime: rt, storage, defer: true });
  const item = {
    address: p.record,
    mint: p.mint,
    custody: asId(addresses(p.mint).custody),
    preparation: p.preparation,
    delegation: p.recordDelegation,
    externalOwner: null,
    evidence: { ...edition.links, sale: edition.links.latest },
    taps: [],
  };
  shop.marketDelegation = p.marketDelegation;
  shop.records.set(1, item);
  rt.sequence = p.settlement.sequence;
  shop.tail = Promise.resolve();
  const accounts = [p.market, p.record];
  shop.commits = new Map([
    [p.market, 5],
    [p.record, 3],
  ]);
  shop.confirmations = new Map(accounts.map((x) => [x, p.settlement.observedBase]));
  const [a, b] = await Promise.all([
    rt.read(BASE, [
      ...accounts,
      p.vault,
      p.mint,
      item.custody,
      tokenAddress(buyer, p.mint),
      tokenAddress(helper, p.mint),
    ]),
    rt.read(ER, accounts),
  ]);
  ensure(!a[5] && !a[6], 'Unexpected pre-existing wallet token account.');
  for (const [i, field] of ['marketAfter', 'recordAfter'].entries()) {
    ensure(
      b[i].owner === asId(PROGRAM) &&
        b[i].data.equals(a[i].data) &&
        a[i].data.toString('base64') === p.snapshot[field],
      'Market or record changed since the first sale.',
    );
  }
  ensure(
    shop.market().members.find((m) => m.key === buyer)?.balance >= 12000,
    'Insufficient buyer test credits.',
  );
  shop.audit();
  return shop;
}
async function move(rt, storage, edition, [a, b]) {
  const shop = await reopen(rt, storage, edition);
  const item = shop.entry(1);
  const initial = shop.read(item);
  const mint = item.mint;
  const buyer = asId(b.publicKey),
    helper = asId(a.publicKey);
  assert.equal(buyer, initial.sale.buyer);
  assert.equal(helper, initial.sale.helper);
  const at = [item.custody, tokenAddress(buyer, mint), tokenAddress(helper, mint)];
  const transfers = [];
  async function snapshot(expected) {
    const [unit, ...rows] = await rt.read(BASE, [mint, ...at]);
    assert.equal(unit.owner, asId(TOKEN_PROGRAM_ID));
    const supply = MintLayout.decode(unit.data);
    assert.ok(
      supply.supply === 1n &&
        !supply.decimals &&
        !supply.freezeAuthorityOption &&
        !supply.mintAuthorityOption,
    );
    const counts = rows.map((row, i) => {
      if (!row) return 0;
      assert.equal(row.owner, asId(TOKEN_PROGRAM_ID));
      const token = AccountLayout.decode(row.data);
      assert.equal(asId(token.mint), mint);
      assert.equal(asId(token.owner), [item.address, buyer, helper][i]);
      return Number(token.amount);
    });
    assert.deepEqual(counts, expected);
    shop.audit();
    return counts;
  }
  async function act(pair, action, params, expected) {
    const intent = {
      actor: asId(pair.publicKey),
      action,
      serial: 1,
      params: { revision: shop.read(item).revision, ...params },
    };
    const state = shop.state(),
      proposal = await shop.prepare(intent);
    const signature = to64(privateSigner(pair)(inspectProposal(state, intent, proposal)));
    const { receipt } = await shop.complete({ id: proposal.id, signature });
    const entry = storage.receipt(receipt);
    await checkReceipt(entry, edition.source, receipt);
    transfers.push(entry);
    const r = shop.read(item);
    assert.equal(r.mint, initial.mint);
    for (const part of ['backing', 'lead']) assert.deepEqual(r[part], initial[part]);
    console.log(action, (await snapshot(expected)).join(' '), entry.payload.transaction.signature);
  }
  await snapshot([1, 0, 0]);
  if (rt.cluster === 'devnet') {
    // Fail closed after an interrupted attempt. Review the signed RPC
    // journal and exact base state before any recovery, never replay blindly.
    writeFileSync(
      intentFile,
      JSON.stringify({ mint, sale: edition.links.latest, started: Date.now() }),
      { flag: 'wx', mode: 0o600 },
    );
  }
  await act(b, 'withdrawToken', {}, [0, 1, 0]);
  await act(b, 'sendToken', { recipient: helper }, [0, 0, 1]);
  await act(a, 'depositToken', {}, [1, 0, 0]);
  await act(a, 'list', { ask: 12000, minimum: 5600 }, [1, 0, 0]);
  await act(b, 'buy', { played: false, expected: 12000 }, [1, 0, 0]);
  assert.equal(shop.read(item).trades, 2);
  assert.equal(shop.read(item).sale.price, 12000);
  assert.deepEqual(shop.read(item), shop.read(item, BASE));
  assert.deepEqual(shop.market(), shop.market(BASE));
  return { format: 'bta.custody.v1', edition, transfers };
}
async function rehearse() {
  const { stack } = await rehearsal();
  try {
    const wallet = Keypair.generate();
    const artists = [Keypair.generate(), Keypair.generate()];
    const runtime = new RpcRuntime(stack, wallet);
    await runtime.boot();
    let edition;
    await exercise({
      runtime,
      artists,
      report: console.log,
      save: (input) => {
        edition = original(input);
      },
    });
    // Exercise the cold start path with empty caches and only the public recording.
    const again = new RpcRuntime(stack, wallet);
    await again.loadNetwork();
    const result = await move(again, new Storage(null, wallet), edition, artists);
    const { report } = await followToken(result, { operator: asId(wallet.publicKey) });
    printCustody(report);
  } finally {
    await stack.stop();
  }
}
async function publicRun() {
  ensure(
    !existsSync(destination) && !existsSync(intentFile),
    'This one-time exercise has already started. Use devnet:verify.',
  );
  const edition = devnetEdition(proof);
  const { r } = await openEdition(edition, samples.devnet.operator);
  ensure(
    r.mint === baseMint && r.sale.price === 8600 && r.sale.reward === 100,
    'Unexpected earlier sale.',
  );
  const { solana, er } = await checkedDevnet();
  const active = await deployed(solana, devnetBuild);
  ensure(active?.authority === proof.operator, 'The deployed program or its authority changed.');
  const confirmed = await confirmIntegration({ ...proof, rpc: solana });
  await checkFinality(solana, proof.recording, confirmed.deploymentSlot);
  await checkRollupHistory(er, proof.recording);
  const wallet = dedicatedWallet();
  ensure(
    asId(wallet.publicKey) === proof.operator &&
      (await solana.getBalance(wallet.publicKey)) >= 30_000_000,
    'Missing dedicated operator or devnet balance.',
  );
  const rt = new ProofTransport(
    {
      connections: { [BASE]: solana, [ER]: er },
      cluster: 'devnet',
      validator,
      engine: 'Solana devnet + MagicBlock Asia',
      binary: active.binary,
    },
    wallet,
  );
  await rt.loadNetwork();
  const packet = await move(rt, new ProofStorage(null, wallet), edition, [
    keyAt(join(dir, 'passer-keypair.json'), r.sale.helper),
    keyAt(join(dir, 'buyer-keypair.json'), r.sale.buyer),
  ]);
  const text = JSON.stringify(packet);
  ensure(!/privateKey|secretKey|keypair/i.test(text), 'Unexpected signing material in export.');
  writeFileSync(destination, text + '\n', { flag: 'wx', mode: 0o600 });
  console.log('Completed the one-time devnet resale. Verify the public receipts before packaging.');
}
try {
  const args = process.argv.slice(2);
  ensure(
    args.length === 1 && ['--local', '--broadcast-devnet'].includes(args[0]),
    'Use --local to rehearse. No public transaction sent.',
  );
  if (args[0] === '--local') await rehearse();
  else await publicRun();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
