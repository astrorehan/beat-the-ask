import { createPrivateKey, createPublicKey, sign, verify, randomBytes } from 'node:crypto';
import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  chmodSync,
  readdirSync,
  unlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';
import { key } from './codec.mjs';
import { PROGRAM_ID } from '../shared/rules.js';
import { encodeSorted } from '../shared/canonical.js';

export function privateSigner(pair) {
  const secret = Buffer.concat([
    Buffer.from('302e020100300506032b657004220420', 'hex'),
    Buffer.from(pair.secretKey.subarray(0, 32)),
  ]);
  const privateKey = createPrivateKey({ key: secret, format: 'der', type: 'pkcs8' });
  return (bytes) => sign(null, bytes, privateKey);
}

export function validSignature(address, bytes, signature) {
  const publicKey = createPublicKey({
    type: 'spki',
    format: 'der',
    key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), key(address).toBuffer()]),
  });
  return verify(null, bytes, publicKey, signature);
}

export function seal(pair, domain, value) {
  const payload = JSON.parse(JSON.stringify(value));
  const body = { domain, issuer: pair.publicKey.toBase58(), program: PROGRAM_ID, payload };
  return { ...body, signature: bs58.encode(privateSigner(pair)(Buffer.from(encodeSorted(body)))) };
}

export function unseal(envelope, expectedDomain, expectedIssuer = null) {
  const { signature, ...body } = envelope;
  if (
    body.domain !== expectedDomain ||
    body.program !== PROGRAM_ID ||
    (expectedIssuer && body.issuer !== expectedIssuer) ||
    !validSignature(body.issuer, Buffer.from(encodeSorted(body)), bs58.decode(signature))
  ) {
    throw Error('Invalid or untrusted ' + expectedDomain + ' signature.');
  }
  return body.payload;
}

function writeAtomic(path, bytes) {
  const tmp = path + '.' + randomBytes(8).toString('hex') + '.tmp';
  writeFileSync(tmp, bytes, { mode: 0o600, flag: 'wx', flush: true });
  renameSync(tmp, path);
}

// Directory is always outside dist/. The server only keeps the local house
// signer. Guest key material is never part of the state or any stored message.
export class Storage {
  constructor(dir = null, operator = null) {
    this.dir = dir;
    this.memory = new Map();
    if (dir) {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const path = join(dir, 'house-keypair.json');
      if (existsSync(path)) {
        const prior = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8'))));
        if (operator && !operator.publicKey.equals(prior.publicKey))
          throw Error('This directory belongs to a different operator.');
        operator = prior;
        chmodSync(path, 0o600);
      } else {
        if (existsSync(join(dir, 'ledger.json')))
          throw Error('Refusing to overwrite a saved market without its house key.');
        operator ??= Keypair.generate();
        writeFileSync(path, JSON.stringify([...operator.secretKey]), { flag: 'wx', mode: 0o600 });
      }
      mkdirSync(join(dir, 'receipts'), { recursive: true, mode: 0o700 });
      this.journal = join(dir, 'notes');
      mkdirSync(this.journal, { recursive: true, mode: 0o700 });
    }
    this.operator = operator ?? Keypair.generate();
    this.issuer = this.operator.publicKey.toBase58();
  }
  load() {
    if (!this.dir) return this.memory.get('ledger') ?? null;
    const path = join(this.dir, 'ledger.json');
    const entries = this.notes();
    if (!existsSync(path)) {
      if (entries.length) throw Error('Found signed game inputs without a starting ledger.');
      return null;
    }
    const envelope = JSON.parse(readFileSync(path, 'utf8'));
    const saved = unseal(envelope, 'bta.snapshot.v1', this.issuer);
    this.head = envelope.signature;
    const accounts = new Map(saved.accounts.map((a) => [a.key, a]));
    const records = new Map(saved.records.map((row) => [row.address, row]));
    for (const file of entries) {
      // An atomic snapshot can land before cleanup of its old inputs.
      const id = Number.parseInt(file, 10);
      if (id <= saved.eventId) continue;
      const seal = JSON.parse(readFileSync(join(this.journal, file), 'utf8'));
      const update = unseal(seal, 'bta.note.v1', this.issuer);
      const { previous, market, record, transaction, start, eventId } = update;
      const item = records.get(record.key);
      if (
        previous !== this.head ||
        eventId !== id ||
        id !== saved.eventId + 1 ||
        !item?.start ||
        item.start.signature !== start ||
        !accounts.has(record.key) ||
        market.key !== saved.accounts[0].key ||
        transaction.label !== 'tap' ||
        transaction.sequence <= saved.sequence
      )
        throw Error('Unexpected or missing note in the signed game journal.');
      accounts.get(market.key).data = market.data;
      accounts.get(record.key).data = record.data;
      item.taps.push(transaction);
      const { bytes, ...summary } = transaction;
      saved.latest = summary;
      saved.eventId = id;
      saved.sequence = transaction.sequence;
      this.head = seal.signature;
    }
    return saved;
  }
  notes() {
    return readdirSync(this.journal)
      .filter((file) => /^[0-9]+\.json$/.test(file))
      .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
  }
  // An input only writes two delegated accounts. Persist that delta plus
  // its exact signed transaction before broadcasting the updated quote.
  // Chaining signatures binds each note to its game and its predecessor,
  // including simultaneous sessions on other records.
  note(update) {
    if (!this.head) throw Error('No signed starting point for a game.');
    const envelope = seal(this.operator, 'bta.note.v1', { ...update, previous: this.head });
    writeAtomic(join(this.journal, update.eventId + '.json'), JSON.stringify(envelope));
    this.head = envelope.signature;
  }
  save(snapshot) {
    if (!this.dir) {
      this.memory.set('ledger', structuredClone(snapshot));
      return;
    }
    const envelope = seal(this.operator, 'bta.snapshot.v1', snapshot);
    writeAtomic(join(this.dir, 'ledger.json'), JSON.stringify(envelope));
    this.head = envelope.signature;
    for (const file of this.notes()) unlinkSync(join(this.journal, file));
  }
  issue(details) {
    const receipt = seal(this.operator, 'bta.receipt.v1', details);
    const id = receipt.signature;
    if (this.dir) writeAtomic(join(this.dir, 'receipts', id + '.json'), JSON.stringify(receipt));
    else this.memory.set(id, receipt);
    return id;
  }
  receipt(id) {
    if (
      typeof id !== 'string' ||
      !/^([1-9A-HJ-NP-Za-km-z]{64,88})$/.test(id) ||
      bs58.decode(id).length !== 64
    )
      return null;
    if (!this.dir) return this.memory.get(id) ?? null;
    const path = join(this.dir, 'receipts', id + '.json');
    if (!existsSync(path)) return null;
    const value = JSON.parse(readFileSync(path, 'utf8'));
    if (value.signature !== id) throw Error('Stored receipt ID differs from signature.');
    unseal(value, 'bta.receipt.v1', this.issuer);
    return value;
  }
}
