import assert from 'node:assert/strict';
import { test } from 'node:test';
import { level1 } from '../src/core/levels/level1.js';
import { blobCentre } from '../src/core/blob.js';
import { level2 } from '../src/core/levels/level2.js';
import { heightAt } from '../src/core/terrain.js';
import { clockSeconds, createWorld, distanceToFlag, singlesLeft } from '../src/core/world.js';
import { apex, BOTH, bump, first, flatLevel, GATHER, grow, holding, LEFT, NONE, placeBlob, RIGHT, run, span, SPLIT, twoBlobs } from './helpers.js';

test('the blob starts resting on the ground at x = 3', () => {
  const world = createWorld(level1);
  const centre = run(world, NONE, 0);
  assert.ok(Math.abs(centre.x - 3) < 0.02);
  assert.ok(centre.y > 2.3 && centre.y < 2.5);
  assert.ok(Math.hypot(centre.vx, centre.vy) < 0.01);
  assert.equal(world.blobs[0].grounded, true);
});

test('a held tilt swings the world to 30° in half a second, and no further', () => {
  const world = createWorld(flatLevel());
  run(world, RIGHT, 0.25);
  assert.ok(Math.abs(world.lean - 0.5) < 1e-9);
  run(world, RIGHT, 0.25);
  assert.ok(Math.abs(world.lean - 1) < 1e-9);
  run(world, RIGHT, 1);
  assert.equal(world.lean, 1);
});

test('a released tilt swings back level just as fast', () => {
  const world = createWorld(flatLevel());
  run(world, LEFT, 1);
  assert.equal(world.lean, -1);
  run(world, NONE, 0.25);
  assert.ok(Math.abs(world.lean + 0.5) < 1e-9);
  run(world, NONE, 0.25);
  assert.ok(Math.abs(world.lean) < 1e-9);
});

test('tilted right the blob rolls right, gathering speed', () => {
  const world = createWorld(flatLevel());
  const early = run(world, RIGHT, 1);
  const late = run(world, RIGHT, 1);
  assert.ok(early.vx > 0.5);
  assert.ok(late.vx > early.vx + 0.5);
  assert.ok(late.x > 4);
});

test('tilted left it rolls left', () => {
  const world = createWorld(flatLevel());
  placeBlob(world, 50, 2.5);
  assert.ok(run(world, LEFT, 2).vx < -1);
});

test('no key moves the blob itself: with the world level it stays where it is', () => {
  const world = createWorld(level1);
  const centre = run(world, NONE, 5);
  assert.ok(Math.abs(centre.x - 3) < 0.02);
});

test('left alone on level ground it slows and comes to rest', () => {
  const world = createWorld(flatLevel());
  const rolling = run(world, RIGHT, 2);
  const slower = run(world, NONE, 3);
  assert.ok(slower.vx < rolling.vx / 2);
  const resting = run(world, NONE, 15);
  assert.ok(Math.abs(resting.vx) < 0.05, `still moving at ${resting.vx}`);
  assert.ok(Math.abs(run(world, NONE, 2).x - resting.x) < 0.05);
});

test('in the dip between D and E it stays in the dip', () => {
  const world = createWorld(level1);
  run(world, RIGHT, 2.6); // over the edge at C, then hands off
  const centre = run(world, NONE, 30);
  assert.ok(centre.x > 14 && centre.x < 20, `ended at ${centre.x}`);
  assert.ok(Math.hypot(centre.vx, centre.vy) < 0.05);
});

test('a full charge throws a blob on the ground up at 7 m/s', () => {
  const world = createWorld(flatLevel());
  const thrown = bump(world, 0.5);
  assert.ok(Math.abs(thrown.vy - 7) < 0.15, `thrown at ${thrown.vy}`);
  assert.equal(world.bumps, 1);
  assert.deepEqual({ strength: world.jolt.strength, thrown: world.jolt.thrown }, { strength: 1, thrown: true });
});

test('the charge is full after half a second: holding longer adds nothing', () => {
  const world = createWorld(flatLevel());
  run(world, BOTH, 0.25);
  assert.ok(Math.abs(world.charge - 0.5) < 1e-9);
  run(world, BOTH, 2);
  assert.equal(world.charge, 1);
  assert.ok(Math.abs(run(world, NONE, 1 / 120).vy - 7) < 0.15);
});

test('the longer the keys were held, the higher the throw', () => {
  const heights = [0.15, 0.3, 0.5].map((seconds) => {
    const world = createWorld(flatLevel());
    bump(world, seconds);
    return apex(world, NONE, 1.5);
  });
  assert.ok(heights[0] < heights[1] && heights[1] < heights[2]);
  assert.ok(heights[2] > 4.3 && heights[2] < 5); // about 2.4 m above where it rested
});

test('a blob already in the air is not thrown again', () => {
  const world = createWorld(flatLevel());
  bump(world, 0.5);
  const before = run(world, BOTH, 0.2);
  const after = run(world, NONE, 1 / 120);
  assert.ok(after.vy < before.vy);
  assert.equal(world.jolt.thrown, false);
  assert.equal(world.bumps, 2);
});

test('holding both tilts keeps the world level while the charge builds', () => {
  const world = createWorld(flatLevel());
  run(world, BOTH, 0.4);
  assert.equal(world.lean, 0);
});

test('at the foot of the ledge, tilting alone does not get the blob over', () => {
  const world = createWorld(level1);
  placeBlob(world, 29.4, 2.5);
  run(world, NONE, 1);
  assert.ok(apex(world, RIGHT, 20) < 3);
  assert.ok(run(world, NONE, 0).x < 30);
});

test('rolling at the ledge from the start, at full tilt, does not get it over either', () => {
  const world = createWorld(level1);
  assert.ok(apex(world, RIGHT, 25) < 3.2);
  assert.ok(run(world, NONE, 0).x < 30);
});

test('from the foot of the ledge, a bump and a tilt get it over', () => {
  const world = createWorld(level1);
  placeBlob(world, 29.4, 2.5);
  run(world, NONE, 1);
  bump(world, 0.5);
  const centre = run(world, RIGHT, 2);
  assert.ok(centre.x > 30.5 && centre.y > 3.2, `ended at ${centre.x}, ${centre.y}`);
});

test('the clock starts with the first tilt', () => {
  const world = createWorld(flatLevel());
  run(world, NONE, 1);
  assert.equal(clockSeconds(world), 0);
  run(world, RIGHT, 0.5);
  run(world, NONE, 0.5);
  assert.equal(clockSeconds(world), 1);
});

test('the level is finished when the blob comes within 1 m of the flag', () => {
  const world = createWorld(level1);
  run(world, RIGHT, 1);
  placeBlob(world, 45.6, 2.2);
  run(world, NONE, 1 / 120);
  assert.ok(distanceToFlag(world, 45.6, 2.2) > 1);
  assert.equal(world.finished, false);
  placeBlob(world, 46.2, 2.2);
  run(world, NONE, 1 / 120);
  assert.ok(distanceToFlag(world, 46.2, 2.2) <= 1);
  assert.equal(world.finished, true);
});

test('once finished the clock stops and the world swings level, whatever is held', () => {
  const world = createWorld(level1);
  run(world, RIGHT, 1);
  placeBlob(world, 46.5, 2.2);
  run(world, RIGHT, 1 / 120);
  const time = clockSeconds(world);
  run(world, RIGHT, 2);
  assert.equal(clockSeconds(world), time);
  assert.equal(world.lean, 0);
  assert.equal(world.finished, true);
});

test('level 1 has five berries, half a metre above the ground', () => {
  const world = createWorld(level1);
  assert.deepEqual(world.berries.map((berry) => berry.x), [11, 17, 23, 34, 41]);
  for (const berry of world.berries) assert.ok(Math.abs(berry.y - heightAt(world.terrain, berry.x) - 0.5) < 1e-9);
});

test('a blob that touches a berry eats it and is one bigger', () => {
  const world = createWorld(flatLevel({ berries: [[6, 2.5], [60, 2.5]] }));
  run(world, RIGHT, 2.5);
  assert.deepEqual(world.berries.map((berry) => berry.eaten), [true, false]);
  assert.equal(world.blobs[0].size, 2);
  assert.equal(world.eaten, 1);
  run(world, NONE, 2);
  assert.ok(Math.abs(world.blobs[0].scale - Math.sqrt(2)) < 1e-9);
});

test('a bigger blob is still soft, still rolls with the tilt and is still thrown by a bump', () => {
  const world = createWorld(flatLevel());
  grow(world, 4);
  const blob = world.blobs[0];
  assert.ok(span(blob, 'x') > 2 && span(blob, 'y') < 1.9, 'it sits flattened');
  assert.ok(Math.abs(bump(world, 0.5).vy - 7) < 0.2);
  run(world, NONE, 2);
  assert.ok(run(world, RIGHT, 2).vx > 1.5);
});

test('split bursts every blob into as many singles as its size, once for each press', () => {
  const world = createWorld(flatLevel());
  grow(world, 3);
  run(world, SPLIT, 0.5);
  assert.equal(world.blobs.length, 3);
  assert.ok(world.blobs.every((blob) => blob.size === 1));
  assert.equal(singlesLeft(world), 3);
  world.blobs[0].size = 2;
  run(world, SPLIT, 0.1); // still the same press
  assert.equal(world.blobs.length, 3);
  run(world, NONE, 0.1);
  run(world, SPLIT, 0.1);
  assert.equal(world.blobs.length, 4);
});

test('after a split each single rolls on its own under the same tilt', () => {
  const world = createWorld(flatLevel());
  grow(world, 4);
  run(world, SPLIT, 1);
  run(world, RIGHT, 2);
  assert.ok(world.blobs.every((blob) => blobCentre(blob).vx > 1));
});

test('while gather is held, singles that touch join into one and the sizes add up', () => {
  const world = twoBlobs(3.9);
  run(world, GATHER, 0.2);
  assert.equal(world.blobs.length, 1);
  assert.equal(world.blobs[0].size, 2);
});

test('without gather, blobs that touch stay two', () => {
  const world = twoBlobs(3.9);
  run(world, NONE, 1);
  assert.equal(world.blobs.length, 2);
});

test('singles that are apart stay apart until the tilt brings them together', () => {
  const world = twoBlobs(8, { ground: [[[0, 60], [0, 2], [14, 2], [14, 60]]], flagX: 0.5 });
  run(world, GATHER, 1);
  assert.equal(world.blobs.length, 2);
  run(world, holding('right', 'gather'), 6); // both against the right wall
  assert.equal(world.blobs.length, 1);
});

test('when the key is let go nothing more joins', () => {
  const world = twoBlobs(8, { ground: [[[0, 60], [0, 2], [14, 2], [14, 60]]], flagX: 0.5 });
  run(world, GATHER, 1);
  run(world, RIGHT, 6);
  assert.equal(world.blobs.length, 2);
});

test('three blobs in a row gathered at once make one of three', () => {
  const world = twoBlobs(3.9);
  world.blobs.push(...twoBlobs(4.8).blobs.slice(1));
  run(world, GATHER, 0.5);
  assert.equal(world.blobs.length, 1);
  assert.equal(singlesLeft(world), 3);
});

test('singles roll through a passage 1.3 m high', () => {
  const world = createWorld(level2);
  placeBlob(world, 15, 3.5);
  assert.ok(run(world, RIGHT, 5).x > 20.5);
});

test('a blob of size 3 does not fit, however hard the world is tilted', () => {
  const world = createWorld({ ...level2, berries: [] });
  grow(world, 3);
  for (let rock = 0; rock < 4; rock++) {
    run(world, RIGHT, 4);
    bump(world, 0.5);
    run(world, RIGHT, 2);
    run(world, LEFT, 1.5);
  }
  assert.ok(run(world, RIGHT, 4).x < 16, `got to ${first(world).x}`);
});

test('a blob that falls 10 m below the lowest ground is lost; the others play on', () => {
  const world = twoBlobs(8, { ground: level2.ground, startX: 3, flagX: 53 });
  placeBlob(world, 40, 3.5);
  run(world, NONE, 1.2);
  assert.equal(world.blobs.length, 2, 'still falling');
  run(world, NONE, 1);
  assert.equal(world.blobs.length, 1);
  assert.equal(world.lost, 1);
  assert.equal(singlesLeft(world), 1);
});

test('when the last blob is lost the level starts over', () => {
  const world = createWorld({ ...level2, berries: [[4, 3.5]] });
  run(world, RIGHT, 1.5);
  assert.equal(world.eaten, 1);
  placeBlob(world, 40, 3.5);
  run(world, NONE, 2.5);
  assert.equal(world.blobs.length, 1);
  assert.ok(Math.abs(first(world).x - 3) < 0.05);
  assert.deepEqual([world.eaten, world.lost, world.clockSteps, world.finished], [0, 0, 0, false]);
});

test('a blob at the flag has arrived: it is counted by its size and leaves the level', () => {
  const world = twoBlobs(8);
  world.blobs[0].size = 3;
  placeBlob(world, 198.5, 2.6);
  run(world, RIGHT, 1 / 120);
  assert.equal(world.arrived, 3);
  assert.equal(world.blobs.length, 1);
  assert.equal(world.finished, false, 'one is still in the level');
  placeBlob(world, 198.5, 2.6);
  run(world, NONE, 1 / 120);
  assert.equal(world.arrived, 4);
  assert.equal(world.finished, true);
});

test('a level ends when no blob is left, with those that came home, even if some were lost', () => {
  const world = twoBlobs(40, { ground: level2.ground, startX: 3, flagX: 53 });
  placeBlob(world, 52.5, 4.6);
  run(world, RIGHT, 3);
  assert.deepEqual([world.arrived, world.lost, world.finished], [1, 1, true]);
});

test('a gate gives way to a blob that is big enough, and to no smaller one', () => {
  const gated = flatLevel({ stones: [{ x: 6, y: 2, width: 1, height: 8, opensFor: 2 }] });
  const small = createWorld(gated);
  assert.ok(run(small, RIGHT, 5).x < 6);
  assert.equal(small.terrain.stones[0].open, false);
  const big = createWorld(gated);
  grow(big, 2);
  assert.ok(run(big, RIGHT, 5).x > 8);
  assert.equal(big.terrain.stones[0].open, true);
});
