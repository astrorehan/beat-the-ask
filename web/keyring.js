// Two independent guest profiles for a single device. A signature never
// travels with any private key data. IndexedDB stores a non-extractable
// CryptoKey on supported secure origins.
import bs58 from 'bs58';
import { ed25519 } from '@noble/curves/ed25519';
import { inspectProposal, addressBytes, to64 } from '../shared/consent.js';
import { PROGRAM_ID, tapIntent } from '../shared/rules.js';

const sessions = new Map();
const storeName = 'signers';
let db;
function openStore() {
  return (db ??= new Promise((resolve, reject) => {
    const opening = indexedDB.open('beat-the-ask.v1', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(storeName);
    opening.onsuccess = () => {
      const result = opening.result;
      result.onversionchange = () => {
        result.close();
        db = null;
      };
      resolve(result);
    };
    opening.onerror = () => reject(opening.error);
    opening.onblocked = () => reject(Error('Another tab is updating the key store.'));
  }));
}
async function access(label, newPair) {
  const database = await openStore();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(storeName, newPair ? 'readwrite' : 'readonly');
    const store = tx.objectStore(storeName);
    const read = store.get(label);
    read.onsuccess = () => {
      // The read and add share a write transaction, including across tabs.
      if (newPair && !read.result) store.add(newPair, label);
    };
    tx.oncomplete = () => resolve(read.result ?? newPair);
    tx.onabort = () => reject(tx.error);
  });
}

async function openSigner(slot) {
  let pair = null,
    persistent = false;
  if (globalThis.crypto?.subtle) {
    try {
      pair = await access(slot);
      persistent = !!pair;
    } catch {
      /* private browsing */
    }
    if (!pair) {
      try {
        pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, false, ['sign', 'verify']);
        pair = await access(slot, pair);
        persistent = true;
      } catch {
        /* use the generated key for this tab only */
      }
    }
    if (pair) {
      const raw = await crypto.subtle.exportKey('raw', pair.publicKey);
      const sign = async (bytes) =>
        new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, pair.privateKey, bytes));
      return { actor: bs58.encode(new Uint8Array(raw)), sign, persistent };
    }
  }
  const secret = crypto.getRandomValues(new Uint8Array(32));
  return {
    actor: bs58.encode(ed25519.getPublicKey(secret)),
    persistent: false,
    sign: (bytes) => ed25519.sign(bytes, secret),
  };
}

async function createGuest(slot, label) {
  const { actor, persistent, sign } = await openSigner(label);
  return Object.freeze({
    actor,
    persistent,
    slot,
    async approve(state, intent, proposal) {
      if (actor !== intent.actor) throw Error('This account changed during confirmation.');
      const bytes = inspectProposal(state, intent, proposal);
      return { id: proposal.id, signature: to64(await sign(bytes)) };
    },
    async strike(record, index, lane) {
      const {
        address,
        serial,
        revision,
        run: { player, startsAt },
      } = record;
      if (
        actor !== player ||
        index < 0 ||
        index > 31 ||
        lane < 0 ||
        lane > 3 ||
        !Number.isInteger(index) ||
        !Number.isInteger(lane)
      )
        throw Error('Invalid note or guest.');
      const bytes = tapIntent(
        addressBytes(PROGRAM_ID),
        addressBytes(address),
        revision,
        startsAt,
        index,
        lane,
      );
      return { actor, serial, revision, startsAt, index, lane, signature: to64(await sign(bytes)) };
    },
  });
}
export function guest(slot = 1, scope = '') {
  if (slot !== 1 && slot !== 2) throw Error('This device has two guest slots.');
  const label = scope ? scope + '.' + slot : slot;
  if (!sessions.has(label)) sessions.set(label, createGuest(slot, label));
  return sessions.get(label);
}
