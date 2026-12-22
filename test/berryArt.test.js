import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawBerries } from '../src/view/berryArt.js';
import { PALETTE } from '../src/view/palette.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';

const berries = [{ x: 11, y: 1.75, eaten: false }, { x: 17, y: 1, eaten: true }, { x: 23, y: 1.75, eaten: false }];

function draw(time = 0) {
  const ctx = fakeContext();
  const fills = [];
  const recorder = new Proxy(ctx, {
    set(target, name, value) {
      if (name === 'fillStyle') fills.push(value);
      return true;
    },
  });
  drawBerries(recorder, berries, time);
  return { ctx, fills };
}

test('every berry that has not been eaten is drawn where it hangs; eaten ones are gone', () => {
  const { ctx } = draw();
  const places = ctx.calls.filter((call) => call.name === 'translate').map((call) => call.args[0]);
  assert.deepEqual(places, [11, 23]);
  assert.equal(countCalls(ctx, 'save'), countCalls(ctx, 'restore'));
});

test('a berry is a raspberry with beads, a shine and a leaf', () => {
  const { fills } = draw();
  for (const colour of ['berry', 'berryShade', 'blobShine', 'leaf']) assert.ok(fills.includes(PALETTE[colour]), colour);
});

test('berries bob, each to its own beat', () => {
  const heightsAt = (time) => draw(time).ctx.calls.filter((call) => call.name === 'translate').map((call) => call.args[1]);
  const [a0, b0] = heightsAt(0);
  const [a1, b1] = heightsAt(0.4);
  assert.notEqual(a0, a1);
  assert.notEqual(a1 - a0, b1 - b0);
  assert.ok(Math.abs(a1 - 1.75) <= 0.05);
});
