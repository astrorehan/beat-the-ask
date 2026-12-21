import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shop } from '../server/shop.mjs';
import { verifyReceipt } from '../server/verify.mjs';
import { customer, single } from './customer.mjs';
import { inspectProposal, readMessage, from64, to64 } from '../shared/consent.js';

test('consent is specific to amount, mode, key, record, memo and account privileges', () => {
  const shop = new Shop({ stock: single }),
    a = customer(shop),
    b = customer(shop);
  a.act('join');
  b.act('join');
  const prepared = a.prepare('buy', { expected: 12800, played: false }, 1);
  const { state, intent, proposal } = prepared;
  const check = (options = {}, request = intent, view = state) =>
    inspectProposal(view, request, { ...proposal, ...options });
  assert.ok(check().length);
  const params = intent.params;
  for (const change of [{ expected: 12000 }, { played: true }, { revision: 42 }])
    assert.throws(() => check({}, { ...intent, params: { ...params, ...change } }));
  assert.throws(() => check({}, { ...intent, actor: b.actor }));
  assert.throws(() => check({ mint: b.actor }));
  assert.throws(() => check({ layer: 'base' }));
  assert.throws(() => check({ ms: proposal.ms + 1 }));
  assert.throws(() => check({}, { ...intent, serial: 2 }));
  assert.throws(() => check({}, intent, { ...state, market: b.actor }));
  const mutate = (fn) => {
    const bytes = from64(proposal.message);
    const data = fn(bytes, readMessage(bytes)) ?? bytes;
    assert.throws(() => check({ message: to64(data) }));
  };
  mutate((bytes) => {
    bytes[1] = 0;
  }); // grant the shop write access to the guest
  mutate((bytes) => {
    bytes[2] = 0;
  });
  mutate((_, message) => {
    message.instructions[0].data[1] ^= 1;
  });
  mutate((_, message) => {
    message.instructions.at(-1).data[5] ^= 1;
  });
  mutate((bytes) => bytes.slice(0, -1));
  mutate((bytes) => Uint8Array.of(...bytes, 0));
  const signed = a.signIntent(prepared);
  assert.equal(shop.complete(signed).record.owner, a.actor);
  assert.throws(() => shop.complete(signed), { code: 'Timeout' });
});

test('press and transfer signatures bind all metadata, every quote and the destination ATA', () => {
  const shop = new Shop({ stock: [] }),
    a = customer(shop),
    b = customer(shop),
    c = customer(shop);
  for (const user of [a, b, c]) user.act('join');
  const { index, asset } = shop.state().recordings[0];
  const params = { index, asset, mix: 2, artwork: 3, title: 'Northbound', ask: 0, minimum: 0 };
  const request = a.prepare('press_archive', params);
  const { state, intent, proposal } = request;
  const bytes = from64(proposal.message);
  readMessage(bytes).instructions[0].data[200] ^= 1;
  assert.throws(() => inspectProposal(state, intent, { ...proposal, message: to64(bytes) }));
  for (const edit of [
    { title: 'Elsewhere' },
    { mix: 1 },
    { artwork: 0 },
    { index: 1 },
    { ask: 9000 },
    { minimum: 5000 },
  ]) {
    assert.throws(() =>
      inspectProposal(state, { ...intent, params: { ...params, ...edit } }, proposal),
    );
  }
  const { serial, receipt } = shop.complete(a.signIntent(request));
  assert.equal(verifyReceipt(shop.storage.receipt(receipt), shop.authority).record, params.title);
  a.act('withdrawToken', {}, serial);
  const transfer = a.prepare('sendToken', { recipient: b.actor }, serial);
  const fake = { ...transfer.intent, params: { ...transfer.intent.params, recipient: c.actor } };
  assert.throws(() => inspectProposal(transfer.state, fake, transfer.proposal));
  shop.complete(a.signIntent(transfer));
  b.act('depositToken', {}, serial);
  b.act('gift', { recipient: c.actor }, serial);
  assert.equal(c.record(serial).owner, c.actor);
  assert.ok(shop.audit());
});
