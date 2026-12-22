import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../src/rules/constants.js';
import { isSolid } from '../src/rules/terrain.js';
import { GATE_WIDTH, PLATE_WIDTH } from '../src/rules/things/gate.js';
import { centreOf, flatWith, hold, radiusOf, worldWith, worldWithBlobInAir } from './helpers/drive.js';

const LEVEL = flatWith([{ kind: 'gate', x: 16, height: 4, plate: 10, needs: 3 }]);
const opened = (events) => events.filter((event) => event.type === 'open');

test('a shut gate is a wall: it stands in the world the blobs touch, not in the level', () => {
  const world = worldWith(LEVEL, [[13, 2]]);
  assert.equal(isSolid(world.terrain, 16, 3), true);
  assert.equal(isSolid(world.level.terrain, 16, 3), false);
  hold(world, 'right', 5);
  const edge = centreOf(world.blobs[0]).x + radiusOf(2);
  assert.ok(edge < 16 - GATE_WIDTH / 2 + 0.25, `the blob's right side is at x ${edge.toFixed(2)}`);
});

test('the plate weighs the blob that stands on it, by its size', () => {
  for (const size of [1, 2]) {
    const world = worldWith(LEVEL, [[10, size]]);
    assert.equal(world.things[0].weight, size);
    assert.equal(world.things[0].opened, false, `${size} is not enough for a plate that needs 3`);
  }
});

test('when the weight is enough the gate sinks into the ground and the way is free', () => {
  const world = worldWith(LEVEL, [[6, 3]]);
  const events = hold(world, 'right', 2.2);
  assert.deepEqual(opened(events), [{ type: 'open', x: 16, y: 0 }]);
  hold(world, 'right', 5);
  assert.equal(world.things[0].open, 1);
  assert.equal(isSolid(world.terrain, 16, 0.5), false);
  assert.ok(centreOf(world.blobs[0]).x > 20, 'the blob rolled through');
});

test('a gate sinks in under a second, and once open it stays open', () => {
  const world = worldWithBlobInAir(LEVEL, 10, 1, 3);
  const [gate] = world.things;
  while (!gate.opened) hold(world, 'none', DT);
  hold(world, 'none', 0.3);
  assert.ok(gate.open > 0.2 && gate.open < 0.9, 'on its way down');
  assert.equal(isSolid(world.terrain, 16, 3.9), false, 'its top has gone down');
  assert.equal(isSolid(world.terrain, 16, 0.3), true, 'its foot not yet');
  hold(world, 'left', 4);
  assert.equal(gate.weight, 0, 'the blob has left the plate');
  assert.equal(gate.open, 1);
  assert.equal(opened(hold(world, 'none', 1)).length, 0, 'it opens once');
});

test('blobs that stand on the plate together are weighed together', () => {
  const pair = flatWith([{ kind: 'gate', x: 16, height: 4, plate: 10, needs: 2 }]);
  const one = worldWith(pair, [[9.5, 1]]);
  assert.equal(one.things[0].opened, false);
  const world = worldWith(pair, [[9.5, 1], [10.5, 1]]);
  assert.equal(world.things[0].opened, true);
});

test('a blob beside the plate or in the air over it weighs nothing', () => {
  const beside = worldWith(LEVEL, [[10 + PLATE_WIDTH / 2 + 0.9, 3]]);
  assert.equal(beside.things[0].weight, 0);
  const world = worldWithBlobInAir(LEVEL, 10, 3.5, 3);
  hold(world, 'none', 0.5);
  assert.equal(world.things[0].weight, 0, 'still falling');
  hold(world, 'none', 1);
  assert.equal(world.things[0].weight, 3, 'landed');
});

test('when the level starts over the gate stands again', () => {
  const pit = flatWith([{ kind: 'gate', x: 16, height: 4, plate: 10, needs: 1 }]);
  const world = worldWith(pit, [[10, 1]]);
  hold(world, 'none', 1.5);
  assert.equal(world.things[0].open, 1);
  world.blobs.length = 0;
  hold(world, 'none', 1.5);
  assert.equal(world.things[0].open, 0);
  assert.equal(isSolid(world.terrain, 16, 3), true);
});
