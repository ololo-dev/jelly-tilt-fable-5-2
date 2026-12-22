import assert from 'node:assert/strict';
import { test } from 'node:test';
import { level2 } from '../src/core/levels/level2.js';
import { createTerrain } from '../src/core/terrain.js';
import { actThings, kindsIn, placeThings } from '../src/core/things/index.js';
import { createWorld } from '../src/core/world.js';
import { flatLevel, NONE, run } from './helpers.js';

const mixed = flatLevel({
  things: [
    { kind: 'wind', x: 10, y: 2, width: 2, height: 2, push: [0, 12] },
    { kind: 'thorns', x: 20, y: 2, width: 1, height: 0.4 },
    { kind: 'wind', x: 30, y: 2, width: 2, height: 2, push: [3, 0] },
  ],
});

test('a level names the kinds of thing it has, each once, in the order they are met', () => {
  assert.deepEqual(kindsIn(mixed), ['wind', 'thorns']);
  assert.deepEqual(kindsIn(level2), []);
});

test('a thing is placed from its entry in the level: its kind, its place, its own numbers', () => {
  const things = placeThings(mixed, createTerrain(mixed));
  assert.deepEqual(things.map((thing) => thing.kind), ['wind', 'thorns', 'wind']);
  assert.deepEqual(things[2].push, [3, 0]);
  assert.notEqual(things[0], mixed.things[0], 'the level itself is not what is played with');
});

test('one more thing of a kind is one more entry: the world plays it with no new code', () => {
  const more = { ...mixed, things: [...mixed.things, { kind: 'bouncer', x: 40, y: 1.5, width: 3, height: 0.5, bounce: 2 }] };
  const world = createWorld(more);
  assert.equal(world.things.length, 4);
  run(world, NONE, 0.5);
  actThings(world);
  assert.equal(world.blobs.length, 1);
});
