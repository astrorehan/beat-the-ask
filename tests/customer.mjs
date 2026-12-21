import { Keypair } from '@solana/web3.js';
import { privateSigner } from '../server/storage.mjs';
import { inspectProposal, addressBytes, to64 } from '../shared/consent.js';
import { PROGRAM_ID, tapIntent, BEAT, LENGTH } from '../shared/rules.js';

export function customer(shop, pair = Keypair.generate()) {
  const actor = pair.publicKey.toBase58();
  const sign = privateSigner(pair);
  const record = (serial) => shop.publicRecord(shop.entry(serial));
  const prepare = (action, params = {}, serial = null) => {
    const intent = {
      actor,
      action,
      serial,
      params: serial ? { revision: record(serial).revision, ...params } : params,
    };
    const state = shop.state();
    const proposal = shop.prepare(intent);
    return { intent, state, proposal };
  };
  const signIntent = ({ intent, state, proposal }) => ({
    id: proposal.id,
    signature: to64(sign(inspectProposal(state, intent, proposal))),
  });
  const act = (...args) => shop.complete(signIntent(prepare(...args)));
  const tap = (rec, index, lane = rec.lanes[index]) => {
    const {
      revision,
      serial,
      run: { startsAt },
    } = rec;
    const bytes = tapIntent(
      addressBytes(PROGRAM_ID),
      addressBytes(rec.address),
      revision,
      startsAt,
      index,
      lane,
    );
    return { actor, serial, revision, startsAt, index, lane, signature: to64(sign(bytes)) };
  };
  function perform(clock, serial, points) {
    const { record: rec } = act('start', {}, serial);
    for (let i = 0; i < Math.ceil(points / 2); i++) {
      clock.ms = rec.run.startsAt + BEAT * i + (i === Math.floor(points / 2) ? 137 : 0);
      shop.tap(tap(rec, i));
    }
    clock.ms = rec.run.startsAt + LENGTH;
    return record(serial);
  }
  return {
    actor,
    sign,
    act,
    prepare,
    signIntent,
    tap,
    record,
    perform,
    pair,
    balance: () => shop.market().members.find((m) => m.key === actor).balance,
  };
}
export const single = [['Afterglow', 0, 0, 128, 64, 0]];
export const fakeClock = () => ({ ms: 1_797_544_600_000 });
