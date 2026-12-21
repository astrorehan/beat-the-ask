import { setTimeout as delay } from 'node:timers/promises';
import { Keypair } from '@solana/web3.js';
import { Storage, privateSigner } from '../../server/storage.mjs';
import { RpcShop } from '../../server/rpc/shop.mjs';
import { STOCK } from '../../server/ledger.mjs';
import { BASE } from '../../server/runtime.mjs';
import { BEAT, LENGTH, PROGRAM_ID, GIFT, price, tapIntent } from '../../shared/rules.js';
import { addressBytes, inspectProposal, to64 } from '../../shared/consent.js';
import { checkDelegation, confirmIntegration } from './evidence.mjs';
import { ensure } from './target.mjs';

// A new, single-record room. Only the two consenting guest keypairs and a
// small reserve of test credits are needed for this particular exercise.
export async function exercise({
  runtime,
  storage = new Storage(null, runtime.operator),
  ...options
}) {
  const shop = await RpcShop.initialize(storage, runtime, [STOCK[0]], GIFT * 2 + 10_000);
  return playSale({ ...options, shop });
}

export async function playSale({
  shop,
  artists = [Keypair.generate(), Keypair.generate()],
  report = () => {},
  save = () => {},
  afterCheck = () => {},
}) {
  const { rt: runtime, storage } = shop;
  const operator = shop.authority,
    cluster = runtime.cluster,
    validator = runtime.validator.toBase58();
  const current = () => shop.publicRecord(shop.entry(1));
  const proof = { cluster, operator, validator, rpc: runtime.connections[BASE] };
  const delegated = await checkDelegation(
    proof.rpc,
    operator,
    validator,
    current().mint,
    shop.entry(1).delegation,
  );
  report('Delegation confirmed', delegated.signature);

  async function act(pair, action, params = {}, serial = null) {
    const actor = pair.publicKey.toBase58();
    if (serial) params = { revision: current().revision, ...params };
    const intent = { actor, action, params, serial };
    const state = shop.state();
    const proposal = await shop.prepare(intent);
    const message = inspectProposal(state, intent, proposal);
    const signature = to64(privateSigner(pair)(message));
    return shop.complete({ id: proposal.id, signature });
  }
  const [a, b] = artists;
  for (const guest of artists) {
    const member = shop.market().members.find((m) => m.key === guest.publicKey.toBase58());
    if (member) ensure(member.balance === GIFT && !member.active, 'Unexpected guest state.');
    else await act(guest, 'join');
  }
  async function take(pair, phrase) {
    const actor = pair.publicKey.toBase58(),
      sign = privateSigner(pair);
    const { record } = await act(pair, 'start', {}, 1);
    const {
      revision,
      serial,
      run: { startsAt },
    } = record;
    // As in the browser, sign and deliver each input on its own beat.
    // The room serializes writes. Waiting for the previous RPC receipt
    // here would incorrectly add its network delay to the next input.
    const pending = [];
    let failure;
    for (let index = 0; index < 32; index++) {
      const lane = (record.lanes[index] + (phrase[index % 8] ? 0 : 1)) % 4;
      const bytes = tapIntent(
        addressBytes(PROGRAM_ID),
        addressBytes(record.address),
        revision,
        startsAt,
        index,
        lane,
      );
      const signature = to64(sign(bytes));
      await delay(Math.max(0, startsAt + index * BEAT - Date.now()));
      if (failure) break;
      pending.push(
        shop.tap({ actor, serial, revision, startsAt, index, lane, signature }).catch((error) => {
          failure ??= error;
        }),
      );
    }
    await Promise.all(pending);
    if (failure) throw failure;
    await delay(Math.max(0, startsAt + LENGTH - Date.now() + 80));
    const points = current().run.points;
    ensure(points > 0, 'No signed notes scored on this connection.');
    return points;
  }
  const first = await take(a, [1, 0, 1, 1, 0, 1, 0, 1]);
  const pass = await act(a, 'finish', { mode: 1 }, 1);
  report('Passed ' + first + '/64', pass.tx.signature);
  const lead = await take(b, [1, 1, 0, 0, 1, 0, 1, 0]);
  const expected = price(current().ask, current().minimum, first, lead).total;
  const sale = await act(b, 'buy', { played: true, expected }, 1);
  report('Bought for ' + expected / 100 + ' credits', sale.tx.signature);
  const recording = {
    press: storage.receipt(shop.entry(1).evidence.press),
    pass: storage.receipt(pass.receipt),
    sale: storage.receipt(sale.receipt),
  };
  await save({ format: 'bta.integration.v1', cluster, operator, validator, recording });
  ensure(shop.audit(), 'Local custody audit failed.');
  const result = await confirmIntegration({ ...proof, recording });
  await afterCheck(shop, sale.record);
  return result;
}
