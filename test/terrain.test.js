import assert from 'node:assert/strict';
import { test } from 'node:test';
import { level1 } from '../src/core/levels/level1.js';
import { level2 } from '../src/core/levels/level2.js';
import { createTerrain, heightAt, inBox, surfaceAt } from '../src/core/terrain.js';

const terrain = createTerrain(level1);
const stony = createTerrain(level2);

/** A surface as [x, y, nx, ny], rounded to the micrometre. */
function spot(surface) {
  return [surface.x, surface.y, surface.nx, surface.ny].map((value) => Math.round(value * 1e6) / 1e6 + 0);
}

test('the ground is straight lines through the points', () => {
  assert.equal(heightAt(terrain, 3), 2);
  assert.equal(heightAt(terrain, 11), 1.25); // halfway down C-D
  assert.equal(heightAt(terrain, 17), 0.5); // the dip
  assert.equal(heightAt(terrain, 47), 1.7); // under the flag
});

test('on the ledge the ground is its upper edge', () => {
  assert.equal(heightAt(terrain, 30), 3.2);
  assert.equal(heightAt(terrain, 29.99), 2);
});

test('everything under the line is solid, and so are the end walls', () => {
  assert.equal(surfaceAt(terrain, 3, 2.1), null);
  assert.equal(surfaceAt(terrain, 29, 3), null); // in front of the ledge
  for (const [x, y] of [[3, 1.9], [31, 3], [-0.1, 5], [50.1, 5]]) assert.notEqual(surfaceAt(terrain, x, y), null);
});

test('a point under the floor is sent straight up to it; the ground does not move', () => {
  assert.deepEqual(surfaceAt(terrain, 4, 1.9), { x: 4, y: 2, nx: 0, ny: 1, vx: 0, vy: 0 });
});

test('a point inside the ledge wall is sent back out of it', () => {
  assert.deepEqual(spot(surfaceAt(terrain, 30.05, 2.6)), [30, 2.6, -1, 0]);
});

test('a point pushed into the corner at the foot of the ledge comes out at the corner', () => {
  const surface = surfaceAt(terrain, 30.01, 1.99);
  assert.deepEqual([surface.x, surface.y], [30, 2]);
  assert.ok(surface.nx < 0 && surface.ny > 0);
});

test('a point exactly on a surface gets that surface\'s own normal', () => {
  const surface = surfaceAt(terrain, 0, 5);
  assert.deepEqual([surface.nx, surface.ny], [1, 0]);
});

test('between two lines of ground is a pit: no ground, free all the way down', () => {
  assert.equal(heightAt(stony, 40), -Infinity);
  assert.equal(surfaceAt(stony, 40, 3), null);
  assert.equal(surfaceAt(stony, 40, -15), null);
  assert.equal(stony.lowest, 2);
});

test('the sides of a pit are cliffs: a point in one is sent back into the pit', () => {
  assert.deepEqual(spot(surfaceAt(stony, 37.9, 1)), [38, 1, 1, 0]);
  assert.deepEqual(spot(surfaceAt(stony, 42.2, -3)), [42, -3, -1, 0]);
});

test('a stone is solid: a point in it is sent to its nearest face', () => {
  assert.deepEqual(spot(surfaceAt(stony, 18, 4.4)), [18, 4.3, 0, -1]); // up into the hanging stone
  assert.deepEqual(spot(surfaceAt(stony, 16.1, 8)), [16, 8, -1, 0]);
  assert.equal(surfaceAt(stony, 18, 4.2), null); // the passage under it
});

test('the passage under the hanging stone is 1.3 m high', () => {
  const [stone] = stony.stones;
  assert.ok(Math.abs(stone.y - heightAt(stony, stone.x + stone.width / 2) - 1.3) < 1e-9);
});

test('a gate that has opened is no longer in the way', () => {
  const gated = createTerrain(level2);
  const gate = gated.stones.find((stone) => stone.opensFor);
  assert.equal(inBox(gate, gate.x + 0.5, gate.y + 1), true);
  gate.open = true;
  assert.equal(inBox(gate, gate.x + 0.5, gate.y + 1), false);
  assert.equal(surfaceAt(gated, gate.x + 0.5, gate.y + 1), null);
});

test('a box on the ground has no face underneath: a point low in it still comes out on top', () => {
  const boxed = createTerrain(level1);
  boxed.boxes.push({ x: 2, y: 2, width: 3, height: 0.4, vx: 1.5, vy: 0 });
  assert.deepEqual(surfaceAt(boxed, 3.5, 2.05), { x: 3.5, y: 2.4, nx: 0, ny: 1, vx: 1.5, vy: 0 });
});

test('slack widens a box on every side', () => {
  const box = { x: 0, y: 0, width: 1, height: 1 };
  assert.equal(inBox(box, 1.05, 0.5), false);
  assert.equal(inBox(box, 1.05, 0.5, 0.1), true);
});
