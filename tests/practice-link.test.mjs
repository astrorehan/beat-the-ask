import { test } from 'node:test';
import assert from 'node:assert/strict';
import { houseCatalog } from '../scripts/arcade.mjs';
import { practiceFragment, openPractice, practiceLink } from '../web/arcade-link.js';
import { arcadeCut } from '../web/catalog-cut.js';
import { handoffPrice } from '../web/arcade-file.js';
import { replayTarget } from '../web/arcade-race.js';
import { price, review } from '../shared/rules.js';
import { buyerMix, soloOffers, takeMix } from '../web/duet.js';
import { soundData } from '../audio/score.js';
import { openEdition } from '../web/edition.js';
import signed from '../assets/afterglow.json' with { type: 'json' };
import first from '../assets/late-note.json' with { type: 'json' };

const catalog = houseCatalog().map((base) => ({
  ...base,
  assist: { points: 0, notes: [], player: null },
}));
const cuts = catalog.map((r) => r.cut);
const lead = Array.from({ length: 32 }, (_, i) => [1, 181, 91, 0][i % 4]);
const helper = Array(32).fill(0).fill(91, 0, 20);
function entry(base, turn) {
  return {
    turn,
    record: {
      ...base,
      owner: 'no-owner-here',
      title: 'ignore this',
      mint: 'no-mint-here',
      run: { player: 'secret', notes: lead, points: 999 },
      assist: { player: 'a guest', notes: helper, points: 900 },
      proof: { press: 'secret' },
    },
  };
}
test('all eight catalogs rebuild race terms, helper notes and first parts from bounded fragments', () => {
  assert.equal(catalog.length, 8);
  for (const base of catalog) {
    assert.equal(arcadeCut(base, cuts), base.cut);
    assert.equal(arcadeCut({ ...base, ask: base.ask + 100 }, cuts), null);
    assert.equal(arcadeCut({ ...base, title: base.title + '!' }, cuts), null);
    assert.equal(arcadeCut({ ...base, minimum: base.minimum - 100 }, cuts), null);
    assert.equal(arcadeCut({ ...base, prices: base.prices.toReversed() }, cuts), null);
    assert.equal(arcadeCut({ ...base, source: 2 }, cuts), null);
    for (const turn of [0, 1, 2]) {
      const fragment = practiceFragment(entry(base, turn));
      assert.equal(fragment.length, turn === 2 ? 161 : 117);
      assert.equal(fragment.startsWith(turn === 1 ? '#duet=v1.' : '#race=v1.'), true);
      assert.doesNotMatch(fragment, /ignore|secret|no-mint|no-owner|guest/);
      const save = openPractice(fragment, catalog);
      assert.equal(save.imported, true);
      assert.equal(save.record.title, base.title);
      assert.equal(save.record.mint, undefined);
      assert.equal(save.record.proof, undefined);
      assert.equal(save.record.run.points, review(lead).points);
      assert.deepEqual(save.record.run.notes, lead);
      assert.equal(save.turn, turn);
      assert.equal(practiceFragment(save), fragment);
      if (turn === 1)
        assert.equal(
          handoffPrice(save.record),
          price(base.ask, base.minimum, review(lead).points).publicPrice,
        );
      const assist = turn === 2 ? review(helper).points : 0;
      assert.equal(save.record.assist.points, assist);
      const target = replayTarget(save, base);
      assert.equal(target.goal, price(base.ask, base.minimum, assist, review(lead).points).total);
    }
  }
});
test('links never export a profile, query, credentials, local filename or extra payload', () => {
  const save = entry(catalog[0], 1);
  const code = practiceFragment(save);
  for (const [address, path] of [
    ['https://user:password@demo.invalid/?guest=2&record=1#foo', '/arcade.html'],
    ['https://demo.invalid/arcade.html?private=secret', '/arcade.html'],
    ['https://demo.invalid/demo/record/Afterglow-Devnet.html', '/demo/Arcade.html'],
    ['https://demo.invalid/tour/Arcade.html', '/tour/Arcade.html'],
    ['https://demo.invalid/private-player.html', null],
    ['file:///home/PRIVATE/BTA-001.html', null],
    ['data:text/plain,example', null],
  ]) {
    const link = practiceLink(save, new URL(address));
    assert.equal(link.href, path ? 'https://demo.invalid' + path + code : null);
    assert.equal(link.code, code);
  }
  for (const host of ['127.0.0.1', '127.0.0.2', '[::1]', 'localhost', 'shop.localhost'])
    assert.equal(practiceLink(save, new URL('http://' + host + ':4173/?guest=2')).local, true);
});
test('invalid practice fragments cannot set prices, load a different pressing or invent notes', () => {
  const code = practiceFragment(entry(catalog[0], 0));
  const pair = practiceFragment(entry(catalog[0], 2));
  const invalidNote = Buffer.from([182, ...lead.slice(1)]).toString('base64url');
  for (const bad of [
    undefined,
    null,
    1,
    '',
    'javascript:alert(1)',
    code.replace('v1', 'v2'),
    code + '\n',
    code + '#',
    code + '&ask=0',
    code + '?wallet=1',
    code.slice(1),
    code.slice(0, -1),
    code.replace(cuts[0], 'a'.repeat(64)),
    code.replace(cuts[0], cuts[0].toUpperCase()),
    code.slice(0, -43) + invalidNote,
    code.slice(0, -43) + 'A'.repeat(43),
    code.slice(0, -1) + 'B',
    pair.replace('race', 'duet'),
    pair + '.' + pair.slice(-43),
    pair.slice(0, -43) + 'A'.repeat(43),
    '#race=' + 'a'.repeat(200000),
  ])
    assert.throws(() => openPractice(bad, catalog));
  for (const values of [
    [91],
    new Array(32),
    Array(32).fill(0),
    [NaN, ...lead.slice(1)],
    [182, ...lead.slice(1)],
  ]) {
    const take = entry(catalog[0], 1);
    take.record.run.notes = values;
    assert.throws(() => practiceFragment(take));
  }
});
test('solo comparison keeps the entire buyer part and recomputes the offer from the original terms', async () => {
  for (const edition of [first, signed]) {
    const { r, story } = await openEdition(edition);
    const before = structuredClone(r);
    const alone = buyerMix(r);
    assert.deepEqual(alone, { ...soundData(r, 'b'), backing: null });
    assert.deepEqual(alone.lead, r.lead.notes);
    assert.notDeepEqual(alone, soundData(r, 'a'));
    assert.equal(soloOffers(story).at(-1).amount, 9600);
    assert.equal(story.quote.total, edition === first ? 8625 : 8600);
    assert.deepEqual(r, before);
    assert.equal(arcadeCut({ ...r, ask: story.ask, minimum: story.minimum }, cuts), cuts[0]);
  }
  for (const base of catalog) {
    const r = {
      ...base,
      run: { player: 'b', notes: lead, points: 32 },
      assist: { player: 'a', notes: helper, points: 40 },
    };
    assert.deepEqual(takeMix(r, 'buyer'), { ...soundData(r, 'run'), backing: null });
    assert.deepEqual(takeMix(r, 'run').backing, helper);
    assert.equal(
      soloOffers({ ...r, notes: lead }).at(-1).amount,
      price(r.ask, r.minimum, 0, review(lead).points).total,
    );
  }
});
