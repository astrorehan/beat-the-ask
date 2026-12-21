import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEAT } from '../shared/rules.js';
import { geometry, laneX, laneAt, laneScale, noteHeight, LEAD_IN } from '../web/perspective.js';

const sizes = [
  [300, 250],
  [330, 841],
  [442.75, 460.28],
  [557, 235],
  [640, 850],
  [896, 1070],
];
test('notes cross the line on the beat at every aspect ratio', () => {
  for (const dims of sizes) {
    const v = geometry(...dims);
    assert.equal(LEAD_IN, BEAT * 4);
    assert.equal(noteHeight(v, LEAD_IN), 0);
    assert.equal(noteHeight(v, 0), v.mark);
    let previous = -Infinity;
    for (let dt = LEAD_IN; dt > -250; dt -= 3.5) {
      const y = noteHeight(v, dt);
      assert.ok(y > previous);
      previous = y;
      assert.ok(dt > 0 ? y < v.mark : y >= v.mark);
      const visibleGap = y - noteHeight(v, dt + BEAT);
      assert.ok(visibleGap > v.thickness * laneScale(v, y));
    }
  }
});

test('touch and perspective agree across each note and at the two outer rails', () => {
  for (const dims of sizes) {
    const v = geometry(...dims);
    for (let y = 0; y <= v.height; y += 5) {
      const w = v.laneWidth * laneScale(v, y);
      for (let lane = 0; lane < 4; lane++) {
        const mid = laneX(v, lane, y);
        for (const shift of [-0.499, 0, 0.499]) assert.equal(laneAt(v, mid + w * shift, y), lane);
        assert.equal(laneAt(v, (v.width * (lane + 0.5)) / 4, y), lane);
      }
      assert.equal(laneAt(v, 0, y), 0);
      assert.equal(laneAt(v, v.width, y), 3);
    }
  }
});
