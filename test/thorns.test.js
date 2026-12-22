import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorld, singlesLeft } from '../src/core/world.js';
import { first, flatLevel, grow, NONE, placeBlob, RIGHT, run, twoBlobs } from './helpers.js';

const PATCH = { kind: 'thorns', x: 8, y: 2, width: 1, height: 0.4 };

function thorny(size) {
  const world = createWorld(flatLevel({ things: [PATCH] }));
  grow(world, size);
  return world;
}

test('a grown blob that rolls into thorns loses one single and is thrown back off them', () => {
  const world = thorny(3);
  for (let i = 0; i < 600 && world.lost === 0; i++) run(world, RIGHT, 1 / 120);
  assert.equal(world.lost, 1);
  assert.equal(world.blobs[0].size, 2);
  assert.ok(first(world).vy > 5 && first(world).vx < -3, 'up and away from the middle of the patch');
  run(world, NONE, 2);
  assert.ok(first(world).x < 8);
  assert.equal(world.lost, 1, 'once thrown clear it is not stung again');
});

test('a blob that comes down on the far half of a patch is thrown on, not back', () => {
  const world = thorny(2);
  placeBlob(world, 8.9, 2.8);
  run(world, NONE, 0.3);
  assert.equal(world.lost, 1);
  assert.ok(first(world).vx > 3);
});

test('a single has nothing to lose but itself', () => {
  const world = twoBlobs(30, { things: [PATCH] });
  placeBlob(world, 8.5, 2.6);
  run(world, NONE, 0.3);
  assert.equal(world.blobs.length, 1);
  assert.deepEqual([world.lost, singlesLeft(world)], [1, 1]);
});

test('when thorns take the last single the level starts over', () => {
  const world = createWorld(flatLevel({ things: [PATCH] }));
  run(world, RIGHT, 0.5);
  placeBlob(world, 8.5, 2.6);
  run(world, NONE, 0.3);
  assert.ok(Math.abs(first(world).x - 3) < 0.05);
  assert.deepEqual([world.lost, world.clockSteps], [0, 0]);
});

test('thorns can be jumped: a bump over the patch costs nothing', () => {
  const world = thorny(2);
  run(world, RIGHT, 1.1);
  run(world, { ...RIGHT, left: true }, 0.5);
  assert.ok(run(world, RIGHT, 2.5).x > 9.5, `landed at ${first(world).x}`);
  assert.equal(world.lost, 0);
});
