import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEP_HZ } from '../src/rules/constants.js';
import { STING_REST } from '../src/rules/things/thorns.js';
import { leftOf } from '../src/rules/world.js';
import { centreOf, FLAT_GROUND, flatWith, hold, levelOf, velocityOf, worldWith } from './helpers/drive.js';

const PATCH = flatWith([{ kind: 'thorns', x: 12, width: 2 }]);
const stings = (events) => events.filter((event) => event.type === 'sting');

/** Rolls a blob of `size` into the patch and returns what happened up to just after the first sting. */
function firstSting(size) {
  const world = worldWith(PATCH, [[7, size]]);
  const events = [];
  while (stings(events).length === 0 && world.steps < 8 * STEP_HZ) events.push(...hold(world, 'right', 1 / STEP_HZ));
  return { world, sting: stings(events)[0] };
}

test('a blob that touches thorns loses one single and is thrown back the way it came', () => {
  const { world, sting } = firstSting(3);
  const [blob] = world.blobs;
  assert.equal(blob.size, 2);
  assert.equal(sting.size, 2, 'the event says what is left of it');
  assert.equal(world.stung, 1);
  assert.equal(leftOf(world), 2);
  const v = velocityOf(blob);
  assert.ok(v.x < -2 && v.y > 2, `thrown back and up: ${v.x.toFixed(1)}, ${v.y.toFixed(1)}`);
  hold(world, 'none', 1);
  assert.ok(centreOf(blob).x < 10.5, 'it lands clear of the patch');
});

test('a single that touches thorns is gone; when it was the last the level starts over', () => {
  const { world, sting } = firstSting(1);
  assert.equal(sting.size, 0);
  assert.equal(world.blobs.length, 0);
  const events = hold(world, 'none', 1.5);
  assert.ok(events.some((event) => event.type === 'startover'));
  assert.equal(world.stung, 0, 'a fresh start');
  assert.equal(world.blobs.length, 1);
});

test('a single and a grown blob are stung by the same rule: one single each time', () => {
  for (const size of [2, 4, 6]) assert.equal(firstSting(size).world.blobs[0].size, size - 1);
});

test('for a moment after a sting a blob cannot be stung again; pushed back in, it is', () => {
  const world = worldWith(PATCH, [[7, 5]]);
  const times = [];
  for (let i = 0; i < 6 * STEP_HZ; i++) {
    if (stings(hold(world, 'right', 1 / STEP_HZ)).length) times.push(world.steps / STEP_HZ);
  }
  assert.ok(times.length >= 3, 'held against the thorns it is stung again and again');
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= STING_REST);
  assert.equal(world.blobs[0].size, 5 - times.length);
});

test('a blob that jumps the patch is not stung', () => {
  const world = worldWith(PATCH, [[7, 1]]);
  hold(world, 'right', 1.2);
  hold(world, 'both', 0.5);
  const events = hold(world, 'right', 2.5);
  assert.equal(stings(events).length, 0);
  assert.ok(centreOf(world.blobs[0]).x > 14);
});

test('thorns hanging from a low roof sting a grown blob and let a single pass under', () => {
  const tunnel = levelOf({
    ground: FLAT_GROUND,
    rocks: [[[10, 1.75], [18, 1.75], [18, 9], [10, 9]]],
    things: [{ kind: 'thorns', x: 14, width: 7, above: 1.3, height: 0.45, hang: true }],
  });
  const single = worldWith(tunnel, [[6, 1]]);
  assert.equal(single.things[0].hangs, true);
  assert.equal(stings(hold(single, 'right', 6)).length, 0);
  assert.ok(centreOf(single.blobs[0]).x > 19);
  const grown = worldWith(tunnel, [[6, 3]]);
  assert.ok(stings(hold(grown, 'right', 4)).length >= 1);
});

test('the same meeting ends the same way every time', () => {
  const a = firstSting(4);
  const b = firstSting(4);
  assert.equal(a.world.steps, b.world.steps);
  assert.deepEqual(centreOf(a.world.blobs[0]), centreOf(b.world.blobs[0]));
});
