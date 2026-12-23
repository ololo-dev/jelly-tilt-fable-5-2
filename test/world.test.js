import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { BUMP_SPEED, DT, FLAG_REACH, GRAVITY, MAX_TILT } from '../src/rules/constants.js';
import { isGrounded } from '../src/rules/softbody.js';
import { leftOf, makeWorld, timeOf } from '../src/rules/world.js';
import { BARE_1, centreOf, hold, sizeOf, speedOf, velocityOf, worldWith } from './helpers/drive.js';
import { DEGREES, FLAT, sizes, xs } from './helpers/flat.js';

describe('the numbers of the brief', () => {
  test('gravity is 10 m/s², the tilt goes to 30°, the bump throws at 7 m/s, the flag reaches 1 m', () => {
    assert.equal(GRAVITY, 10);
    assert.ok(Math.abs(MAX_TILT - 30 * DEGREES) < 1e-12);
    assert.equal(BUMP_SPEED, 7);
    assert.equal(FLAG_REACH, 1);
  });

  test('the blob starts resting on the ground at x = 3', () => {
    const world = makeWorld(BARE_1);
    assert.equal(centreOf(world.blobs[0]).x.toFixed(9), '3.000000000');
    assert.ok(Math.abs(Math.min(...world.blobs[0].y.subarray(0, world.blobs[0].n)) - 2) < 1e-9, 'its lowest point is on the ground');
    assert.ok(isGrounded(world.blobs[0]));
    assert.ok(speedOf(world.blobs[0]) < 1e-4, 'it is at rest from the first step');
    assert.equal(world.steps, 0);
    const before = centreOf(world.blobs[0]);
    hold(world, 'none', 2);
    assert.ok(Math.abs(centreOf(world.blobs[0]).x - 3) < 1e-6, 'and it stays there');
    assert.ok(Math.abs(centreOf(world.blobs[0]).y - before.y) < 1e-4);
  });
});

describe('the same speed on every machine', () => {
  test('the world advances only in fixed steps of 1/240 s', () => {
    assert.equal(DT, 1 / 240);
    const world = makeWorld(BARE_1);
    hold(world, 'right', 1);
    assert.equal(world.steps, 240);
    assert.equal(timeOf(world), 1);
  });

  test('the same inputs give the same run, bit for bit', () => {
    const run = () => {
      const world = makeWorld(BARE_1);
      hold(world, 'right', 3);
      hold(world, 'both', 0.3);
      hold(world, 'left', 2);
      return [Array.from(world.blobs[0].x), Array.from(world.blobs[0].vy), world.tilt, world.bumps];
    };
    assert.deepEqual(run(), run());
  });
});

/* ---------- grow, split, gather ---------- */

describe('split', () => {
  test('one press bursts every blob into as many singles as its size', () => {
    const world = worldWith(FLAT, [[8, 3], [20, 2], [30, 1]]);
    const events = hold(world, 'none', DT, { split: true });
    assert.deepEqual(events.filter((e) => e.type === 'split').map((e) => e.size), [3, 2]);
    assert.equal(world.blobs.length, 6);
    assert.ok(world.blobs.every((blob) => blob.size === 1));
    assert.equal(leftOf(world), 6, 'nothing is lost or made by splitting');
    assert.equal(hold(world, 'none', 1, { split: true }).filter((e) => e.type === 'split').length, 0, 'holding the key does not split again');
  });

  test('the singles push apart and come to rest side by side, none inside another', () => {
    const world = worldWith(FLAT, [[10, 5]]);
    hold(world, 'none', DT, { split: true });
    hold(world, 'none', 5);
    const at = xs(world);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 0.85, `singles ${(at[i] - at[i - 1]).toFixed(2)} m apart`);
    for (const blob of world.blobs) assert.ok(Math.abs(sizeOf(blob).width - 1) < 0.15, 'each is 1 m across');
  });

  test('each single rolls on its own under the same tilt', () => {
    const world = worldWith(FLAT, [[10, 3]]);
    hold(world, 'none', DT, { split: true });
    hold(world, 'none', 3);
    hold(world, 'right', 1.5);
    assert.ok(world.blobs.every((blob) => velocityOf(blob).x > 1.5));
    assert.ok(world.blobs.every((blob) => blob.id > 0) && new Set(world.blobs.map((blob) => blob.id)).size === 3);
  });
});

describe('gather', () => {
  test('singles that touch while gather is held join into one blob, and the sizes add up', () => {
    const world = worldWith(FLAT, [[2, 1], [4, 1], [7, 2]]);
    hold(world, 'left', 5);
    assert.equal(world.blobs.length, 3, 'touching without gather, they stay three');
    const events = hold(world, 'left', 1, { gather: true });
    assert.deepEqual(sizes(world), [4]);
    assert.deepEqual(events.filter((e) => e.type === 'join').map((e) => e.size).at(-1), 4);
    assert.equal(leftOf(world), 4);
  });

  test('singles that are apart stay apart until the tilt brings them together', () => {
    const world = worldWith(FLAT, [[10, 1], [14, 1]]);
    hold(world, 'none', 2, { gather: true });
    assert.equal(world.blobs.length, 2);
    hold(world, 'left', 6, { gather: true });
    assert.deepEqual(sizes(world), [2]);
  });

  test('when gather is let go nothing more joins', () => {
    const world = worldWith(FLAT, [[10, 1], [14, 1]]);
    hold(world, 'none', 1, { gather: true });
    hold(world, 'left', 6);
    assert.equal(world.blobs.length, 2, 'side by side at the wall, still two');
    assert.ok(xs(world)[1] - xs(world)[0] < 1.2);
  });
});
