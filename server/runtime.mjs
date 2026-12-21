import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Keypair, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js';
import { MagicSVM } from '@magicblock-labs/magicsvm';
import bs58 from 'bs58';
import { PROGRAM } from './instructions.mjs';
import { RuleError, hash, key } from './codec.mjs';
import { privateSigner, validSignature } from './storage.mjs';

export const BINARY = fileURLToPath(new URL('../program/beat_the_ask.so', import.meta.url));
export const DEVNET_BINARY = fileURLToPath(new URL('../program/beat_the_ask_v3.so', import.meta.url));
export const BINARY_HASH = hash(readFileSync(BINARY)).toString('hex');
export const MEMO = key('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
export const BASE = 'base';
export const ER = 'ephemeral';

// Compile the guest-approved legacy message once. Use Node's Ed25519 for
// the operator and verify every signer before the validator checks it too.
// Populating from the compiled Message preserves its exact account order.
export function sponsor(operator) {
  const sign = privateSigner(operator);
  return (tx) => {
    const message = tx.compileMessage();
    const data = message.serialize();
    const keys = message.accountKeys.slice(0, message.header.numRequiredSignatures);
    if (!keys[0]?.equals(operator.publicKey))
      throw new RuleError('Unexpected transaction fee payer.', 'Payer', 403);
    const signatures = keys.map((address, i) => {
      const sig =
        i === 0 ? sign(data) : tx.signatures.find((row) => address.equals(row.publicKey))?.signature;
      if (!sig || !validSignature(address, data, sig))
        throw new RuleError('The transaction is missing a valid signature.', 'Signature', 403);
      return bs58.encode(sig);
    });
    return Transaction.populate(message, signatures);
  };
}

export function buildTx(authority, blockhash, ixs, label) {
  const tx = new Transaction({ feePayer: authority, recentBlockhash: blockhash });
  tx.add(...ixs);
  // In MagicSVM an expired blockhash immediately invalidates every message
  // awaiting its second signature. Keep concurrent user intents valid while
  // giving repeated sample, delegation and settlement instructions distinct IDs.
  const memo = 'BTA1 ' + label + ' ' + randomBytes(10).toString('hex');
  tx.add(new TransactionInstruction({ programId: MEMO, keys: [], data: Buffer.from(memo) }));
  return tx;
}

export function failure(error, logs = []) {
  const first = logs.find((l) => l.includes('Error Code: '));
  if (first) {
    const message =
      first.match(/Error Message: (.+)/)?.[1]?.replace(/\.\.$/, '.') ||
      'The program rejected this action.';
    const failure = new RuleError(message, first.match(/Error Code: (\w+)/)?.[1] || 'Program');
    failure.logs = logs;
    return failure;
  }
  const err = Error('SVM execution failed (' + String(error) + '). ' + logs.slice(-6).join(' '));
  err.logs = logs;
  return err;
}

export class LocalRuntime {
  constructor({ operator = Keypair.generate(), now = Date.now, funds = 20_000_000_000n } = {}) {
    this.now = now;
    this.operator = operator;
    this.sign = sponsor(operator);
    this.authority = operator.publicKey;
    this.svm = new MagicSVM()
      .withSigverify(true)
      .withBlockhashCheck(true)
      .withTransactionHistory(2048n);
    this.svm.addProgramFromFile(PROGRAM, BINARY);
    this.validator = new PublicKey(this.svm.validatorIdentity().toBytes());
    this.clock();
    const fund = this.svm.airdrop(this.authority, BigInt(funds));
    if (fund?.err) throw failure(fund.err(), fund.meta().logs());
    this.sequence = 0;
    this.cluster = 'local';
  }
  clock() {
    const clock = this.svm.getClock();
    clock.unixTimestamp = BigInt(Math.floor(this.now() / 1000));
    this.svm.setClock(clock);
    return Number(clock.unixTimestamp);
  }
  rent(size) {
    return Number(this.svm.minimumBalanceForRentExemption(BigInt(size)));
  }
  get(address, target = ER) {
    const a = this.svm.getAccountFor(key(address), { target });
    if (!a.exists) return null;
    return {
      key: key(address).toBase58(),
      owner: new PublicKey(a.programAddress.toBytes()).toBase58(),
      data: Buffer.from(a.data),
      lamports: Number(a.lamports),
      executable: a.executable,
    };
  }
  restore({ key: address, owner, data, lamports, executable = false }) {
    this.svm.setAccount({
      address: key(address),
      programAddress: key(owner),
      data: Buffer.from(data),
      lamports: BigInt(lamports),
      executable,
    });
  }
  tx(target, ixs, label) {
    return buildTx(this.authority, this.svm.latestBlockhashFor({ target }), ixs, label);
  }
  send(target, ixs, label, signers = []) {
    const tx = this.tx(target, ixs, label);
    if (signers.length) tx.partialSign(...signers);
    return this.submit(target, tx, label);
  }
  submit(target, tx, label) {
    const blockTime = this.clock();
    const start = performance.now();
    tx = this.sign(tx);
    const before = this.svm.getAccountFor(this.authority, { target }).lamports;
    const execute = performance.now();
    const result = this.svm.sendTransaction(tx, { target });
    const end = performance.now();
    if (result.err) throw failure(result.err(), result.meta().logs());
    const after = this.svm.getAccountFor(this.authority, { target }).lamports;
    return {
      label,
      target,
      blockTime,
      sequence: ++this.sequence,
      ts: this.now(),
      cluster: this.cluster,
      signature: bs58.encode(tx.signature),
      bytes: tx.serialize({ verifySignatures: false }).toString('base64'),
      runtimeMs: +(end - execute).toFixed(3),
      signedMs: +(end - start).toFixed(3),
      units: Number(result.computeUnitsConsumed()),
      payerChange: Number(after - before),
    };
  }
}
