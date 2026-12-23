import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import level2 from '../src/levels/level2.js';
import { DT, STEP_HZ } from '../src/rules/constants.js';
import { LEVELS, makeLevel } from '../src/rules/levels.js';
import { heightAt, isSolid } from '../src/rules/terrain.js';
import { inputAt, inputOf } from '../src/rules/walkthrough.js';
import { makeWorld, stepWorld } from '../src/rules/world.js';
import { centreOf, hold, LEVEL_2, levelOf, worldWith } from './helpers/drive.js';
import { FLAT_GROUND, sizes, xs } from './helpers/flat.js';

describe('the squeeze', () => {
  // Level 2: two berries under the arch make a blob of three; the squeeze starts at x = 15.
  const atTheSqueeze = () => {
    const world = makeWorld(LEVEL_2);
    hold(world, 'right', 5);
    return world;
  };

  test('a blob of size 3 does not fit, however hard the world is tilted', () => {
    const plans = [
      [['right', 12]],
      [['left', 2], ['right', 8]],
      [['left', 5], ['right', 10]],
      [['left', 1], ['right', 1], ['left', 1], ['right', 1], ['left', 1], ['right', 6]],
      [['both', 0.5], ['right', 4], ['both', 0.5], ['right', 4]],
      [['left', 5], ['right', 2.5], ['both', 0.5], ['right', 6]],
    ];
    for (const plan of plans) {
      const world = atTheSqueeze();
      assert.deepEqual(sizes(world), [3]);
      let furthest = 0;
      for (const [what, seconds] of plan) {
        for (let i = 0; i < seconds * STEP_HZ; i++) {
          stepWorld(world, inputOf({ hold: what }));
          furthest = Math.max(furthest, centreOf(world.blobs[0]).x);
        }
      }
      assert.ok(furthest < 15.6, `plan ${JSON.stringify(plan)} got the blob to x ${furthest.toFixed(2)}`);
    }
  });

  test('singles roll through it', () => {
    const world = atTheSqueeze();
    hold(world, 'right', DT, { split: true });
    hold(world, 'right', 3.2);
    assert.equal(world.blobs.length, 3);
    assert.ok(xs(world)[0] > 20, `the last single is at x ${xs(world)[0].toFixed(1)}, past the squeeze`);
  });

  test('a blob of size 4 or 6 does not fit either', () => {
    for (const size of [4, 6]) {
      const world = worldWith(levelOf({ ground: FLAT_GROUND, rocks: [[[20, 1.3], [26, 1.3], [26, 9], [20, 9]]], start: 5, flag: 39 }), [[8, size]]);
      hold(world, 'right', 10);
      assert.ok(centreOf(world.blobs[0]).x < 20.2);
    }
  });
});

describe('level 2 asks for all of it', () => {
  const without = (drop) => makeLevel({ ...level2, walkthrough: level2.walkthrough.filter((entry) => !drop(entry)) }, 2);
  const played = (level, seconds) => {
    const world = makeWorld(level);
    const events = [];
    for (let i = 0; i < seconds * STEP_HZ && !world.finished; i++) {
      stepWorld(world, inputAt(level.walkthrough, world.steps));
      events.push(...world.events.filter((e) => e.type !== 'land'));
    }
    return { world, events };
  };

  test('the berries under the arches cannot be jumped over: every one is eaten on the way', () => {
    let passed = 0;
    for (let run = 1.5; run < 2.7; run += 0.15) {
      const world = makeWorld(LEVEL_2);
      hold(world, 'right', run);
      hold(world, 'both', 0.5);
      hold(world, 'right', 3);
      assert.equal(world.bumps, 1);
      const through = centreOf(world.blobs[0]).x > 11;
      passed += Number(through);
      assert.ok(!through || world.eaten >= 1, `a bump after ${run.toFixed(2)} s cleared the first berry`);
    }
    assert.ok(passed >= 4, 'most of those runs did go on under the arch');
  });

  test('without the split nothing gets past the squeeze', () => {
    const { world } = played(without((entry) => entry.split), 30);
    assert.equal(world.finished, false);
    assert.ok(Math.max(...xs(world)) < 15.6);
  });

  test('without the bump the wall after the basin stops them, gathered or not', () => {
    const noBumps = { ...level2, walkthrough: level2.walkthrough.filter((entry) => entry.hold !== 'both') };
    for (const data of [noBumps, { ...noBumps, walkthrough: noBumps.walkthrough.filter((entry) => !entry.gather) }]) {
      const level = makeLevel(data, 2);
      const world = makeWorld(level);
      let furthest = 0;
      const plan = [...level.walkthrough, { step: 5000, hold: 'left' }, { step: 5800, hold: 'right' }, { step: 7500, hold: 'left' }, { step: 7700, hold: 'right' }];
      for (let i = 0; i < 40 * STEP_HZ; i++) {
        stepWorld(world, inputAt(plan, world.steps));
        furthest = Math.max(furthest, ...xs(world));
      }
      assert.equal(world.bumps, 0);
      assert.ok(furthest < 36, `tilting alone got a blob to x ${furthest.toFixed(2)}`);
    }
  });

  test('without the jump the pit takes the blob, and the level starts over', () => {
    const { events } = played(without((entry) => entry.step === 4220), 24);
    const kinds = events.map((e) => e.type);
    assert.ok(kinds.includes('lost'));
    assert.ok(kinds.indexOf('startover') > kinds.indexOf('lost'));
  });

  test('its walkthrough does all of it, in order: eat, split, squeeze, eat, gather, bump, bump, home', () => {
    const { world, events } = played(LEVEL_2, 30);
    assert.equal(world.finished, true);
    const kinds = events.map((e) => e.type);
    const order = ['eat', 'eat', 'split', 'eat', 'eat', 'eat', 'join', 'join', 'bump', 'bump', 'home', 'finish'];
    assert.deepEqual(kinds, order);
    assert.deepEqual(events.filter((e) => e.type === 'home').map((e) => e.size), [6]);
  });
});

test('level 2 has a passage 1.3 m high, a pit, a ledge and at least five berries', () => {
  const { terrain, berries } = LEVELS[1];
  assert.ok(berries.length >= 5);
  assert.equal(terrain.strips.length, 2, 'two strips of ground: a pit between them');
  const roomAt = (x) => {
    let y = heightAt(terrain, x) + 0.01;
    while (!isSolid(terrain, x, y) && y < 20) y += 0.01;
    return y - heightAt(terrain, x);
  };
  assert.ok(Math.abs(roomAt(17.5) - 1.3) < 0.02, `the squeeze is ${roomAt(17.5).toFixed(2)} m high`);
  assert.ok(Math.abs(roomAt(11) - 2.1) < 0.02, 'the arch before it has room for a blob of three');
  assert.ok(Math.abs(heightAt(terrain, 36.01) - heightAt(terrain, 35.99) - 1.8) < 0.05, 'the wall after the basin');
});

/* ---------- the world: twelve levels, each a place of its own ---------- */
