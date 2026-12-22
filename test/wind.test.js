import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorld } from '../src/core/world.js';
import { apex, first, flatLevel, grow, NONE, placeBlob, run } from './helpers.js';

const UPDRAFT = { kind: 'wind', x: 10, y: 2, width: 4, height: 8, push: [0, 12] };

function windy(thing, size = 1) {
  const world = createWorld(flatLevel({ things: [thing] }));
  if (size > 1) grow(world, size);
  placeBlob(world, 12, first(world).y);
  return world;
}

test('an updraft stronger than gravity lifts a single', () => {
  const world = windy(UPDRAFT);
  assert.ok(apex(world, NONE, 3) > 6);
});

test('the same updraft lets a grown blob sink: it has less skin for its weight', () => {
  const world = windy(UPDRAFT, 4);
  assert.ok(apex(world, NONE, 3) < 3.6);
  assert.equal(world.blobs[0].grounded, true);
});

test('only the points inside the box are pushed: beside it nothing happens', () => {
  const world = windy({ ...UPDRAFT, x: 30 });
  assert.ok(apex(world, NONE, 2) < 2.5);
});

test('a wind blows the way its push points', () => {
  const world = windy({ ...UPDRAFT, push: [-6, 0] });
  assert.ok(run(world, NONE, 1).vx < -1);
});
