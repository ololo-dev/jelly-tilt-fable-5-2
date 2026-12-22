import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorld } from '../src/core/world.js';
import { apex, bump, first, flatLevel, grow, NONE, placeBlob, RIGHT, run } from './helpers.js';

/** A flat level with a drum set into the ground from x = 10 to 16. */
function drumLevel(bounce) {
  return flatLevel({
    ground: [[[0, 60], [0, 2], [10, 2], [10, 1.5], [16, 1.5], [16, 2], [200, 2], [200, 60]]],
    things: [{ kind: 'bouncer', x: 10, y: 1.5, width: 6, height: 0.5, bounce }],
  });
}

/** A world with the blob dropped onto the drum from `height` above its skin. */
function dropped(bounce, height, size = 1) {
  const world = createWorld(drumLevel(bounce));
  if (size > 1) grow(world, size);
  placeBlob(world, 13, 2 + height + first(world).y - 2);
  return world;
}

test('a blob that rolls onto a drum is held up by the skin and is not thrown', () => {
  const world = createWorld(drumLevel(2));
  assert.ok(apex(world, RIGHT, 4) < 2.75);
  assert.ok(first(world).x > 10);
});

test('a blob resting on a drum counts as on the ground: a bump throws it', () => {
  const world = dropped(2, 0);
  run(world, NONE, 6);
  assert.equal(world.blobs[0].grounded, true);
  assert.ok(Math.abs(first(world).vy) < 0.2, `it rests, moving at ${first(world).vy}`);
  assert.ok(bump(world, 0.5).vy > 6.5);
});

test('a blob dropped on a drum sinks into the skin and is sent back up', () => {
  const world = dropped(1.5, 2);
  let lowest = Infinity;
  for (let i = 0; i < 100; i++) lowest = Math.min(lowest, ...world.blobs[0].points.map((point) => run(world, NONE, 1 / 120) && point.y));
  assert.ok(lowest < 1.95 && lowest > 1.5, `sank to ${lowest}`);
  assert.ok(apex(world, NONE, 1.5) > 3.6);
});

test('the faster it came, the faster it leaves', () => {
  const tops = [1, 3].map((height) => {
    const world = dropped(1.5, height);
    run(world, NONE, 1.1);
    return apex(world, NONE, 2);
  });
  assert.ok(tops[1] > tops[0] + 0.8, `rose to ${tops}`);
});

test('a drum with more bounce sends the same drop higher: with enough, higher than it fell from', () => {
  const tops = [1, 2.4].map((bounce) => {
    const world = dropped(bounce, 2);
    run(world, NONE, 0.9);
    return apex(world, NONE, 2);
  });
  assert.ok(tops[0] < 4.4 && tops[1] > 4.6, `rose to ${tops}`);
});

test('a single and a grown blob are sent back by the same rule', () => {
  const rises = [1, 4].map((size) => {
    const world = dropped(2, 2, size);
    const rest = first(world).y - 2;
    run(world, NONE, 0.9);
    return apex(world, NONE, 2) - rest;
  });
  assert.ok(Math.abs(rises[0] - rises[1]) < 0.9, `rose by ${rises}`);
});

test('the same drop ends the same way every time', () => {
  const ends = [0, 1].map(() => run(dropped(2, 2.5), NONE, 3));
  assert.deepEqual(ends[0], ends[1]);
});
