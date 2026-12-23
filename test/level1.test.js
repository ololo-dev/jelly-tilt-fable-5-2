import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { STEP_HZ } from '../src/rules/constants.js';
import { LEVELS } from '../src/rules/levels.js';
import { isGrounded } from '../src/rules/softbody.js';
import { heightAt } from '../src/rules/terrain.js';
import { HOLDS } from '../src/rules/walkthrough.js';
import { stepWorld } from '../src/rules/world.js';
import { centreOf, hold, sizeOf, worldWithBlobAt } from './helpers/drive.js';

describe('a soft blob', () => {
  test('sitting on a slope it flattens against the slope', () => {
    const world = worldWithBlobAt(11, 1.9);
    const blob = world.blobs[0];
    hold(world, 'left', 0.3); // lean the world so the blob sits still on the slope for a moment
    const length = Math.hypot(6, 1.5);
    assert.ok(isGrounded(blob));
    assert.ok(Math.abs(blob.nx - 1.5 / length) < 0.02 && Math.abs(blob.ny - 6 / length) < 0.02, 'the slope pushes along its normal');
    let touching = 0;
    for (let i = 0; i < blob.n; i++) {
      if (Math.abs(blob.y[i] - (2 - (blob.x[i] - 8) / 4)) < 1e-6) touching++;
    }
    assert.ok(touching >= 2, `${touching} points lie along the slope`);
  });

  test('leaning on the ledge wall at full tilt it flattens against wall and floor', () => {
    const world = worldWithBlobAt(29.3, 2.6);
    hold(world, 'right', 3);
    const blob = world.blobs[0];
    const onWall = Array.from(blob.x.subarray(0, blob.n)).filter((x) => Math.abs(x - 30) < 1e-6).length;
    const onFloor = Array.from(blob.y.subarray(0, blob.n)).filter((y) => Math.abs(y - 2) < 1e-6).length;
    assert.ok(onWall >= 2, `${onWall} points on the wall`);
    assert.ok(onFloor >= 2, `${onFloor} points on the floor`);
    assert.ok(sizeOf(blob).width < 1, 'squeezed between the pull and the wall');
  });
});

describe('the ledge', () => {
  const overTheLedge = (world) => centreOf(world.blobs[0]).x > 30;

  // Holds a side for a while and reports how high the blob's centre got near the ledge.
  function highestNearLedge(world, what, seconds) {
    let highest = 0;
    for (let i = 0; i < seconds * STEP_HZ; i++) {
      stepWorld(world, HOLDS[what]);
      const c = centreOf(world.blobs[0]);
      if (c.x > 28) highest = Math.max(highest, c.y);
    }
    return highest;
  }

  test('a blob resting at its foot does not get over it by tilting alone', () => {
    const world = worldWithBlobAt(29.4, 2.6);
    hold(world, 'right', 10);
    assert.ok(!overTheLedge(world), `x ${centreOf(world.blobs[0]).x}`);
    assert.ok(centreOf(world.blobs[0]).y < 2.8);
  });

  test('not with a run-up from the far wall either, nor by rocking the world', () => {
    const plans = [
      [['left', 8], ['right', 14]],
      [['left', 3], ['right', 3], ['left', 3], ['right', 6]],
      [['left', 1.2], ['right', 1.2], ['left', 1.2], ['right', 1.2], ['left', 1.2], ['right', 5]],
      [['left', 5], ['right', 4.5], ['none', 0.4], ['right', 6]],
    ];
    for (const plan of plans) {
      const world = worldWithBlobAt(29.4, 2.6);
      const highest = Math.max(...plan.map(([what, seconds]) => highestNearLedge(world, what, seconds)));
      assert.ok(!overTheLedge(world), `plan ${JSON.stringify(plan)} got to x ${centreOf(world.blobs[0]).x}`);
      assert.ok(highest < 3.2, `centre rose to ${highest}`);
    }
  });

  test('it takes a bump: charged at the foot of the ledge and let go with the right side held', () => {
    const world = worldWithBlobAt(29.4, 2.6);
    hold(world, 'right', 1);
    hold(world, 'both', 0.5);
    hold(world, 'right', 2.5);
    assert.ok(overTheLedge(world), `x ${centreOf(world.blobs[0]).x}`);
    assert.ok(centreOf(world.blobs[0]).y > 3.4, 'it is up on the shelf');
    assert.equal(world.bumps, 1);
  });

  test('a weak bump is not enough', () => {
    const world = worldWithBlobAt(29.4, 2.6);
    hold(world, 'right', 1);
    hold(world, 'both', 0.2);
    hold(world, 'right', 2.5);
    assert.ok(!overTheLedge(world));
  });
});

test('level 1 has the twelve points of the brief, A to L, in order', () => {
  const expected = [
    [0, 8], [0, 2], [8, 2], [14, 0.5], [20, 0.5], [26, 2],
    [30, 2], [30, 3.2], [38, 3.2], [44, 1.7], [50, 1.7], [50, 8],
  ];
  assert.deepEqual(LEVELS[0].terrain.strips, [expected.map(([x, y]) => ({ x, y }))]);
});

test('on level 1 the blob starts at x = 3 and the flag stands on the ground at x = 47', () => {
  assert.equal(LEVELS[0].startX, 3);
  assert.deepEqual(LEVELS[0].flag, { x: 47, y: 1.7 });
});

test('level 1 has five berries, half a metre above the ground, at x = 11, 17, 23, 34 and 41', () => {
  const { berries, terrain } = LEVELS[0];
  assert.deepEqual(berries.map((berry) => berry.x), [11, 17, 23, 34, 41]);
  for (const berry of berries) assert.ok(Math.abs(berry.y - heightAt(terrain, berry.x) - 0.5) < 1e-9);
  assert.deepEqual(berries[1], { x: 17, y: 1 });
});
