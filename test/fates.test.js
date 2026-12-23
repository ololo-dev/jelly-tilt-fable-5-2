import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { BUMP_SPEED, DT, STEP_HZ } from '../src/rules/constants.js';
import { distanceToFlag } from '../src/rules/fates.js';
import { inputOf } from '../src/rules/walkthrough.js';
import { leftOf, makeWorld, stepWorld, timeOf } from '../src/rules/world.js';
import { BARE_1, centreOf, hold, LEVEL_1, LEVEL_2, levelOf, moveTo, sizeOf, velocityOf, worldWith, worldWithBlobAt } from './helpers/drive.js';
import { FLAT, FLAT_GROUND } from './helpers/flat.js';

describe('the flag', () => {
  test('it stands on the ground at x = 47', () => {
    assert.deepEqual(BARE_1.flag, { x: 47, y: 1.7 });
  });

  test('the level is finished when the blob comes within 1 m of it, and the time is kept', () => {
    const world = worldWithBlobAt(44.5, 2.3);
    assert.equal(world.finished, false);
    assert.ok(distanceToFlag(world.level, world.blobs[0]) > 1);
    const events = [];
    while (!world.finished && world.steps < 20 * STEP_HZ) {
      events.push(...hold(world, 'right', DT));
    }
    assert.ok(world.finished);
    const home = events.find((e) => e.type === 'home');
    assert.ok(Math.abs(home.x - 46) < 0.05, 'a blob on the ground is home 1 m before the pole');
    assert.equal(world.blobs.length, 0, 'it has left the level');
    assert.equal(world.arrived, 1);
    const finish = events.find((e) => e.type === 'finish');
    assert.equal(finish.time, timeOf(world));
    assert.ok(finish.time > 0.5 && finish.time < 5);
  });

  test('the clock starts with the first touch of the world and stops at the flag', () => {
    const world = makeWorld(BARE_1);
    hold(world, 'none', 1);
    assert.equal(timeOf(world), 0);
    hold(world, 'right', 0.5);
    hold(world, 'none', 0.5);
    assert.ok(Math.abs(timeOf(world) - 1) < 1e-9);
    const done = worldWithBlobAt(45.8, 2.3);
    hold(done, 'right', 1.5);
    assert.ok(done.finished);
    const time = timeOf(done);
    hold(done, 'right', 1);
    assert.equal(timeOf(done), time);
  });

  test('after the flag the world goes level and takes no more input', () => {
    const world = worldWithBlobAt(45.8, 2.3);
    hold(world, 'right', 1.5);
    assert.ok(world.finished);
    hold(world, 'both', 1);
    const events = hold(world, 'left', 1);
    assert.equal(world.tilt, 0);
    assert.equal(world.charge, 0);
    assert.equal(world.bumps, 0);
    assert.deepEqual(events.filter((e) => e.type !== 'land'), []);
  });

  test('flying high over the pole does not count as reaching the flag', () => {
    const world = worldWithBlobAt(47, 2.3);
    assert.equal(world.arrived, 1, 'set down at the pole, the blob is home');
    const far = makeWorld(BARE_1);
    for (let i = 0; i <= far.blobs[0].n; i++) {
      far.blobs[0].x[i] += 44;
      far.blobs[0].y[i] += 4.5;
    }
    assert.ok(distanceToFlag(far.level, far.blobs[0]) > 1, `${distanceToFlag(far.level, far.blobs[0])} m from the pole top`);
  });
});

describe('eating', () => {
  test('a blob that touches a berry eats it and is one bigger: about √2 m across', () => {
    const world = makeWorld(LEVEL_1);
    const events = hold(world, 'right', 3.6);
    const eat = events.find((e) => e.type === 'eat');
    assert.deepEqual([eat.x, eat.size], [11, 2]);
    assert.equal(world.eaten, 1);
    assert.equal(world.berries[0].eaten, true);
    assert.equal(world.blobs[0].size, 2);
    assert.equal(leftOf(world), 2);
    const world2 = worldWith(FLAT, [[10, 2]]);
    const { width } = sizeOf(world2.blobs[0]);
    assert.ok(Math.abs(width - Math.SQRT2) < 0.2, `a blob of two is ${width.toFixed(2)} m across`);
  });

  test('a berry is eaten once, and a blob that misses it does not grow', () => {
    const world = makeWorld(levelOf({ ground: FLAT_GROUND, start: 5, flag: 39, berries: [[8, 0.5], [12, 6]] }));
    hold(world, 'right', 5);
    assert.equal(world.eaten, 1, 'the one in its way, not the one high above');
    assert.equal(world.blobs[0].size, 2);
    assert.deepEqual(world.berries.map((berry) => berry.eaten), [true, false]);
  });

  test('a bigger blob is still soft, still rolls with the tilt and is still thrown by a bump', () => {
    const world = worldWith(FLAT, [[10, 4]]);
    const blob = world.blobs[0];
    const rest = sizeOf(blob);
    assert.ok(rest.width > rest.height + 0.05, 'it flattens under its own weight');
    hold(world, 'right', 1.5);
    assert.ok(velocityOf(blob).x > 1.5, 'it rolls');
    hold(world, 'none', 3);
    hold(world, 'both', 0.5);
    hold(world, 'none', DT);
    assert.ok(Math.abs(velocityOf(blob).y - BUMP_SPEED) < 0.15, 'thrown at 7 m/s like a single');
    const landing = hold(world, 'none', 3).find((e) => e.type === 'land');
    assert.ok(landing.speed > 4);
    assert.ok(Math.abs(sizeOf(blob).width - 2) < 0.3, 'and it is about 2 m across again');
  });
});

describe('lost', () => {
  test('a blob that falls 10 m below the lowest ground is lost, and the count of those left goes down', () => {
    const world = worldWith(LEVEL_2, [[33, 2], [40, 1]]);
    moveTo(world.blobs[1], 45, 3);
    const events = hold(world, 'none', 2.5);
    assert.deepEqual(events.filter((e) => e.type === 'lost').map((e) => e.size), [1]);
    assert.equal(leftOf(world), 2);
    assert.equal(world.blobs.length, 1);
    assert.equal(hold(world, 'none', 3).some((e) => e.type === 'startover'), false, 'one is left: the level goes on');
  });

  test('when the last one is lost the level starts over', () => {
    const world = makeWorld(LEVEL_2);
    hold(world, 'right', 2);
    moveTo(world.blobs[0], 45, 3);
    const kinds = hold(world, 'none', 4.5).map((e) => e.type);
    assert.ok(kinds.includes('lost'));
    assert.ok(kinds.indexOf('startover') > kinds.indexOf('lost'));
    assert.equal(world.finished, false);
    assert.ok(world.steps < 2.5 * STEP_HZ, 'the steps are counted from the new start');
    assert.ok(Math.abs(centreOf(world.blobs[0]).x - 3) < 0.01, 'the blob is back at the start');
    assert.equal(timeOf(world), 0);
    assert.equal(world.eaten, 0);
  });

  test('between the loss and the new start the level stands empty: none are left', () => {
    const world = makeWorld(LEVEL_2);
    moveTo(world.blobs[0], 45, 3);
    while (world.blobs.length) hold(world, 'none', DT);
    assert.equal(leftOf(world), 0);
    hold(world, 'none', 0.5);
    assert.equal(world.blobs.length, 0, 'for a moment');
  });
});

describe('home', () => {
  test('a blob that comes within 1 m of the flag leaves the level and is counted by its size', () => {
    const world = worldWith(FLAT, [[30, 3], [20, 1]]);
    const events = hold(world, 'right', 4.5);
    const home = events.filter((e) => e.type === 'home');
    assert.equal(home[0].size, 3);
    assert.ok(home[0].x > 37.9 && home[0].x < 38.1);
    assert.ok(world.arrived >= 3);
  });

  test('the level is finished when no blob is left, and the result is how many arrived', () => {
    const world = worldWith(FLAT, [[30, 3], [20, 1]]);
    world.started = true;
    let finishedAt = 0;
    for (let i = 0; i < 12 * STEP_HZ && !world.finished; i++) {
      stepWorld(world, inputOf({ hold: 'right' }));
      if (world.arrived === 3 && world.blobs.length === 1) assert.equal(world.finished, false, 'one is still on its way');
      finishedAt = world.steps;
    }
    assert.equal(world.finished, true);
    assert.equal(world.arrived, 4);
    assert.equal(world.clockSteps, finishedAt, 'the clock stops when the last one is home');
    hold(world, 'left', 1);
    assert.equal(world.clockSteps, finishedAt);
  });

  test('if some were lost the level still finishes with those that came home', () => {
    const world = worldWith(LEVEL_2, [[54, 2], [40, 1]]);
    moveTo(world.blobs[1], 45, 3);
    const events = hold(world, 'right', 6);
    assert.deepEqual(events.filter((e) => e.type === 'lost').length, 1);
    assert.equal(world.finished, true);
    assert.equal(world.arrived, 2);
    assert.equal(events.some((e) => e.type === 'startover'), false);
  });
});
