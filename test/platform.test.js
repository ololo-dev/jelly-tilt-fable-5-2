import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorld } from '../src/core/world.js';
import { first, flatLevel, grow, NONE, placeBlob, RIGHT, run } from './helpers.js';

const LIFT = { kind: 'platform', x: 10, y: -2, width: 3, height: 4, to: [10, 2], seconds: 2, rest: 1 };
const TRAY = { kind: 'platform', x: 20, y: 6, width: 5, height: 0.4, rim: 1, to: [30, 6], seconds: 4, rest: 1 };

function withThing(thing) {
  return createWorld(flatLevel({ things: [thing] }));
}

test('a platform glides to its other end in its seconds, rests there, and glides back', () => {
  const world = withThing(LIFT);
  const [lift] = world.things;
  run(world, NONE, 1);
  assert.ok(Math.abs(lift.y) < 1e-9, 'halfway after half the time');
  run(world, NONE, 1);
  assert.equal(lift.y, 2);
  run(world, NONE, 1);
  assert.deepEqual([lift.y, lift.parts[0].vy], [2, 0]);
  run(world, NONE, 2);
  assert.ok(Math.abs(lift.y + 2) < 1e-9);
  run(world, NONE, 1.5);
  assert.ok(lift.y > -2 && lift.parts[0].vy > 0, 'and off again');
});

test('it eases out of each end and is fastest in the middle', () => {
  const world = withThing(LIFT);
  const [lift] = world.things;
  const [deck] = lift.parts;
  run(world, NONE, 0.1);
  const early = deck.vy;
  run(world, NONE, 0.9);
  assert.ok(early > 0 && deck.vy > 4 * early);
});

test('a lift carries a blob up with it, whatever its size', () => {
  for (const size of [1, 4]) {
    const world = withThing(LIFT);
    grow(world, size);
    run(world, NONE, 3); // down again and resting, top level with the ground
    placeBlob(world, 11.5, first(world).y);
    run(world, NONE, 3.5);
    assert.ok(first(world).y > 5.8 + Math.sqrt(size) * 0.3, `size ${size} got to ${first(world).y}`);
  }
});

test('a tray has a wall on each end, as high as its rim, and all of it moves together', () => {
  const world = withThing(TRAY);
  const [tray] = world.things;
  assert.deepEqual(tray.parts.map((part) => [part.x, part.y, part.width, part.height]), [[20, 6, 5, 0.4], [20, 6.4, 0.4, 1], [24.6, 6.4, 0.4, 1]]);
  run(world, NONE, 2);
  assert.deepEqual(tray.parts.map((part) => Math.round((part.x - tray.x) * 10) / 10), [0, 0, 4.6]);
  assert.ok(tray.parts.every((part) => part.vx === tray.parts[0].vx && part.vx > 0));
});

test('a blob in a tray is carried across by it, with no key held', () => {
  const world = withThing(TRAY);
  placeBlob(world, 22.5, 7);
  run(world, NONE, 4.5);
  assert.ok(first(world).x > 31 && first(world).x < 34, `carried to ${first(world).x}`);
  assert.ok(first(world).y > 6.6);
});

test('a platform in the way is a wall: it pushes what it meets', () => {
  const world = withThing({ ...LIFT, x: 6, y: 2, to: [6, 2] });
  assert.ok(run(world, RIGHT, 4).x < 6);
});
