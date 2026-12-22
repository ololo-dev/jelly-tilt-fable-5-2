import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEP_RATE } from '../src/core/constants.js';
import { level2 } from '../src/core/levels/level2.js';
import { createSession, startDemo, stepSession } from '../src/core/session.js';
import { createWorld } from '../src/core/world.js';
import { rollingSpeed, witness } from '../src/ui/happenings.js';
import { BOTH, flatLevel, GATHER, grow, NONE, placeBlob, RIGHT, run, shortLevels, SPLIT, twoBlobs, watch } from './helpers.js';

const kinds = (events) => [...new Set(events.map((event) => event.kind))];

test('a blob at rest makes nothing happen', () => {
  assert.deepEqual(watch(createWorld(flatLevel()), NONE, 1), []);
});

test('a landing is reported once, with the speed of the fall: a higher drop lands harder', () => {
  const [low, high] = [3.5, 7].map((height) => {
    const world = createWorld(flatLevel());
    placeBlob(world, 3, height);
    return watch(world, NONE, 1.5).filter((event) => event.kind === 'land');
  });
  assert.equal(low[0].blob.size, 1);
  assert.ok(low[0].speed > 3 && high[0].speed > low[0].speed + 3);
});

test('rolling along level ground is no fall, however fast', () => {
  const world = createWorld(flatLevel());
  const lands = watch(world, RIGHT, 3).filter((event) => event.kind === 'land');
  assert.ok(lands.every((event) => event.speed < 1));
  assert.ok(rollingSpeed(world) > 3);
});

test('a blob in the air is not rolling', () => {
  const world = createWorld(flatLevel());
  placeBlob(world, 3, 9);
  run(world, NONE, 0.5);
  assert.equal(rollingSpeed(world), 0);
});

test('a bump is reported with its strength', () => {
  const world = createWorld(flatLevel());
  run(world, BOTH, 0.25);
  const [bump] = watch(world, NONE, 0.1).filter((event) => event.kind === 'bump');
  assert.ok(Math.abs(bump.strength - 0.5) < 0.02);
});

test('a berry eaten, a split and a gather are told apart, each with its blob', () => {
  const world = createWorld(flatLevel({ berries: [[3, 2.5], [3.2, 2.5]] }));
  assert.deepEqual(kinds(watch(world, NONE, 0.1)), ['berry']);
  const burst = watch(world, SPLIT, 0.1).filter((event) => event.kind === 'split');
  assert.equal(burst.length, 3);
  assert.equal(new Set(burst.map((event) => event.blob)).size, 3);
  run(world, NONE, 1);
  const joined = watch(world, { ...GATHER, left: true }, 6).filter((event) => event.kind === 'gather');
  assert.ok(joined.length >= 1 && joined.every((event) => world.blobs.includes(event.blob)));
});

test('thorns sting a grown blob and cost a single', () => {
  const world = createWorld(flatLevel({ things: [{ kind: 'thorns', x: 8, y: 2, width: 1, height: 0.4 }] }));
  grow(world, 3);
  const seen = watch(world, RIGHT, 4);
  assert.ok(kinds(seen).includes('sting') && kinds(seen).includes('lost'));
});

test('a blob that comes home is counted; the last one home is the flag', () => {
  const world = twoBlobs(30, { flagX: 40 });
  run(world, NONE, 1);
  placeBlob(world, 39.5, 2.5);
  assert.deepEqual(kinds(watch(world, NONE, 0.1)), ['home']);
  placeBlob(world, 39.5, 2.5);
  assert.deepEqual(kinds(watch(world, NONE, 0.1)).sort(), ['flag', 'home']);
});

test('when the last blob falls out the level starts over, and that is a loss', () => {
  const world = createWorld({ ...level2, berries: [] });
  placeBlob(world, 40, 3.5); // over the pit
  assert.deepEqual(kinds(watch(world, NONE, 2.5)), ['lost']);
  assert.equal(world.blobs.length, 1);
});

test('the demo going on to the next level is not a loss', () => {
  const session = createSession(shortLevels(2));
  startDemo(session);
  const seen = [];
  for (let i = 0; i < 12 * STEP_RATE && session.index === 0; i++) {
    seen.push(...witness(() => session.world, () => stepSession(session, NONE)));
  }
  assert.equal(session.index, 1);
  assert.ok(!kinds(seen).includes('lost') && kinds(seen).includes('flag'));
});
