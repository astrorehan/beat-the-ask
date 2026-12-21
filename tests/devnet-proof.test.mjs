// These are entirely offline. Live public history is checked by devnet:verify.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import proof from '../assets/devnet-proof.json' with { type: 'json' };
import local from '../assets/afterglow.json' with { type: 'json' };
import { samples, devnetEdition } from '../shared/samples.js';
import { openEdition } from '../web/edition.js';
import { verifyReceipt } from '../server/verify.mjs';
import { devnetBuild } from '../scripts/devnet/binary.mjs';
import { validator } from '../scripts/devnet/target.mjs';
import { checkFinality, checkRollupHistory } from '../scripts/devnet/evidence.mjs';
import { challengeFor, replayTaps } from '../web/story.js';
import { priceTrail } from '../web/sale.js';

test('the public replay and the buyer challenge come from the actual devnet sale', async () => {
  const edition = devnetEdition(proof);
  assert.equal(edition.source.binary, devnetBuild.hash);
  assert.equal(proof.validator, validator);
  const { r, story, signatures, inputs, baseCommits, verified } = await openEdition(
    edition,
    samples.devnet.operator,
  );
  assert.equal(signatures, 158);
  assert.equal(inputs, 64);
  assert.equal(baseCommits, 3);
  assert.equal(r.title, 'Afterglow');
  assert.equal(r.mint, '5YdgxT1yJQXmqJEHjMduQkAmdpiqZwUJEPdVRxNLRWTC');
  assert.equal(r.owner, proof.recording.sale.payload.actor);
  assert.equal(r.sale.helper, proof.recording.pass.payload.actor);
  assert.equal(r.backing.points, 40);
  assert.equal(r.lead.points, 32);
  const race = challengeFor(story, r);
  assert.deepEqual([story.ask, race.prices[0], race.goal], [12800, 10800, 8600]);
  assert.deepEqual([story.quote.extra, story.quote.seller, story.quote.helper], [1000, 8500, 100]);
  for (const [name, rec] of Object.entries(proof.recording)) {
    const match = verified.get(rec.signature);
    assert.equal(match.check.notes, name === 'press' ? 0 : 32);
    const replay = verifyReceipt(rec, samples.devnet.operator);
    assert.equal(replay.transactionsReplayed, name === 'press' ? 2 : 35);
    if (name === 'sale') assert.equal(replay.payment, race.goal);
  }
});

test('the replay shows signed wrong keys, distinguishes silence and uses the exact offer delta', async () => {
  const data = devnetEdition(proof);
  const { r, story, verified } = await openEdition(data);
  const road = priceTrail(story, true);
  const { beats } = verified.get(data.links.backing).check;
  for (const id of [data.links.backing, data.links.lead]) {
    const { check, p } = verified.get(id);
    for (const hit of check.beats) {
      const tap = p.taps.find((row) => row.signature === hit.proof.transaction);
      assert.equal(tap.target, 'ephemeral');
      assert.equal(hit.proof.rpcMs, tap.rpcMs);
      assert.equal(hit.proof.slot, tap.slot);
      assert.match(hit.proof.guestSignature, /^[1-9A-HJ-NP-Za-km-z]{86,88}$/);
      assert.notEqual(hit.proof.guestSignature, tap.signature);
    }
  }
  const turns = replayTaps(r.lanes, beats, road);
  assert.deepEqual(turns[0], { time: 1, pressed: 'K', points: 2, label: 'Perfect · −2 cr' });
  assert.deepEqual(turns[1], { time: 501, pressed: 'K', points: 0, label: 'Wanted J' });
  const [silence, miss] = replayTaps(
    [3, 2],
    [{ beat: 2, lane: 'J', offset: 201, points: 0 }],
    [{ amount: 12800 }, { amount: 12800 }, { amount: 12800 }],
  );
  assert.equal(silence.pressed, null);
  assert.equal(silence.label, 'No tap');
  assert.equal(miss.label, 'Miss');
  const buyer = replayTaps(r.lanes, verified.get(data.links.lead).check.beats, priceTrail(story));
  assert.equal(buyer[0].label, 'Perfect · −1.37 cr');
  assert.equal(buyer[1].label, 'Perfect · −1.38 cr');
});

test('the recorded sale requires successful finalized history at all seven expected slots', async () => {
  const slots = [534759536, 534759654, 534759661, 534759665, 534759674, 534760132, 534760220];
  const results = slots.map((slot) => ({ slot, err: null, confirmationStatus: 'finalized' }));
  const verify = (value) =>
    checkFinality(
      {
        async getSignatureStatuses(ids, options) {
          assert.deepEqual(options, { searchTransactionHistory: true });
          assert.equal(ids.length, slots.length);
          assert.equal(ids[0], samples.devnet.deployment);
          assert.equal(ids.at(-1), proof.recording.sale.payload.settlement.observedBase.signature);
          return { value };
        },
      },
      proof.recording,
      slots[0],
    );
  assert.equal(await verify(results), 7);
  for (const broken of [
    null,
    { slot: 0 },
    { err: 'rejected' },
    { confirmationStatus: 'confirmed' },
  ]) {
    const list = results.slice();
    list[3] = broken && { ...results[3], ...broken };
    await assert.rejects(verify(list), /finality/);
  }
});

test('each tap must be present at its own finalized slot on the rollup', async () => {
  const history = new Map();
  for (const { payload: p } of Object.values(proof.recording)) {
    for (const step of [p.transaction, p.settlement, p.start, ...(p.taps ?? [])])
      if (step)
        history.set(step.signature, { slot: step.slot, err: null, confirmationStatus: 'finalized' });
  }
  const rpc = {
    async getSignatureStatuses(ids, options) {
      assert.equal(options.searchTransactionHistory, true);
      assert.equal(ids.length, 72);
      return { value: ids.map((id) => history.get(id) ?? null) };
    },
  };
  assert.equal(await checkRollupHistory(rpc, proof.recording), 72);
  const tap = proof.recording.pass.payload.taps[15].signature;
  history.get(tap).slot++;
  await assert.rejects(checkRollupHistory(rpc, proof.recording), /MagicBlock Asia/);
  history.delete(tap);
  await assert.rejects(checkRollupHistory(rpc, proof.recording), /MagicBlock Asia/);
});

test('a relabeled local recording, substituted guest or edited payment cannot earn the devnet badge', async () => {
  const wrong = structuredClone(local);
  wrong.source.cluster = 'devnet';
  await assert.rejects(openEdition(wrong));
  const copy = structuredClone(proof);
  copy.recording.pass = local.receipts.find((e) => e.payload.action === 'finish');
  assert.throws(() => devnetEdition(copy));
  assert.throws(() => devnetEdition({ ...proof, validator: proof.operator }));
  for (const change of [
    (e) => {
      e.links.latest = e.links.press;
    },
    (e) => {
      e.source.binary = local.source.binary;
    },
    (e) => {
      e.receipts[1].payload.taps.pop();
    },
    (e) => {
      e.receipts[1].payload.settlement.observedBase.signature = 'forged';
    },
    (e) => {
      e.receipts[1].payload.snapshot.marketAfter = e.receipts[1].payload.snapshot.marketBefore;
    },
  ]) {
    const edition = structuredClone(devnetEdition(proof));
    change(edition);
    await assert.rejects(openEdition(edition));
  }
});
