import { Ed25519Program, Keypair } from '@solana/web3.js';
import { getAssociatedTokenAddressSync, AccountLayout, MintLayout } from '@solana/spl-token';
import { LocalRuntime, BASE, ER } from '../server/runtime.mjs';
import { Contract, edition, PROGRAM, ARCHIVES } from '../server/instructions.mjs';
import { decodeMarket, decodeRecord } from '../server/codec.mjs';
import { tapIntent, BEAT, LENGTH } from '../shared/rules.js';

export function signBytes(pair, message) {
  const ix = Ed25519Program.createInstructionWithPrivateKey({ privateKey: pair.secretKey, message });
  return ix.data.subarray(48, 112);
}

export function sandbox() {
  let time = 1_797_544_600_000;
  const runtime = new LocalRuntime({ now: () => time });
  const contract = new Contract(runtime.authority);
  const txs = [];
  function send(target, ixs, tag, signer) {
    const receipt = runtime.send(
      target,
      ixs,
      tag,
      signer && signer !== runtime.operator ? [signer] : [],
    );
    txs.push(receipt);
    return receipt;
  }
  const base = (...args) => send(BASE, ...args);
  const er = (...args) => send(ER, ...args);
  function join(pair = Keypair.generate(), gift) {
    er(contract.join(pair.publicKey, gift), 'join', pair);
    return pair;
  }
  function prepare() {
    const mint = Keypair.generate();
    base(contract.prepare(mint.publicKey, runtime.rent(82)), 'prepare', mint);
    base(contract.delegate(runtime.validator, mint.publicKey), 'delegate-record');
    return mint.publicKey;
  }
  function play(pair, mint, action, fields, ms = time) {
    return er(contract.play(pair.publicKey, mint, action, fields, ms), action, pair);
  }
  function press(index = 0, params = {}, pair = runtime.operator, mint = prepare()) {
    play(pair, mint, 'press_archive', {
      asset: ARCHIVES[index].asset,
      index,
      artwork: 0,
      mix: 0,
      title: 'Afterglow',
      ask: 12800,
      minimum: 6400,
      ...params,
    });
    return mint;
  }
  const record = (mint, layer = ER) => decodeRecord(runtime.get(edition(mint).address, layer).data);
  const book = (layer = ER) => decodeMarket(runtime.get(contract.market, layer).data);
  const member = (pair, layer = ER) =>
    book(layer).members.find((p) => p.key === pair.publicKey.toBase58());
  const save = (kind = 'both', mint, release = false) =>
    er(contract.save(kind, release, mint), 'save-' + kind);
  function start(pair, mint, lag = 0) {
    play(pair, mint, 'start', { lag, revision: record(mint).revision });
    return record(mint);
  }
  function strike(pair, mint, afterStart, i, lane = afterStart.lanes[i], error = 0) {
    const {
      revision,
      run: { startsAt, lagMs },
    } = afterStart;
    time = startsAt + i * BEAT + lagMs + error;
    const message = tapIntent(
      PROGRAM.toBytes(),
      edition(mint).address.toBytes(),
      revision,
      startsAt,
      i,
      lane,
    );
    const sig = signBytes(pair, message);
    return er(
      contract.tap(pair.publicKey, mint, { revision, startsAt, index: i, lane }, time, sig),
      'tap',
    );
  }
  function perform(pair, mint, points) {
    const initial = start(pair, mint);
    for (let i = 0; i < Math.ceil(points / 2); i++)
      strike(pair, mint, initial, i, undefined, i === Math.floor(points / 2) ? 130 : 0);
    time = initial.run.startsAt + LENGTH;
    return record(mint);
  }
  base(contract.initialize(10_000_000), 'initialize');
  base(contract.delegate(runtime.validator), 'delegate-market');
  return {
    get now() {
      return time;
    },
    set now(n) {
      time = n;
    },
    base,
    er,
    contract,
    runtime,
    txs,
    join,
    prepare,
    play,
    press,
    start,
    strike,
    perform,
    record,
    book,
    member,
    save,
    token(mint, pair) {
      const ata = getAssociatedTokenAddressSync(mint, pair.publicKey ?? pair, true);
      const data = runtime.get(ata, BASE)?.data;
      return data && AccountLayout.decode(data);
    },
    mintData(mint) {
      return MintLayout.decode(runtime.get(mint, BASE).data);
    },
  };
}
