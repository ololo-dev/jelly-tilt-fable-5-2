import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../src/rules/constants.js';
import { radiusOf } from '../src/rules/softbody.js';
import { WIND_SPEED } from '../src/rules/things/wind.js';
import { bottomOf, centreOf, flatWith, hold, kick, levelOf, velocityOf, worldWith, worldWithBlobInAir } from './helpers/drive.js';

const UPDRAFT = flatWith([{ kind: 'wind', x: 10, width: 3, height: 5, blow: [0, 18] }]);
const HEADWIND = flatWith([{ kind: 'wind', x: 22, width: 8, height: 5, blow: [-8, 0] }]);

const STILL = flatWith([]);

// The change of a blob's velocity in one step, as an acceleration.
function changeIn(level, x, y, size, moving) {
  const world = worldWithBlobInAir(level, x, y, size);
  kick(world.blobs[0], moving[0], moving[1]);
  const before = velocityOf(world.blobs[0]);
  hold(world, 'none', DT);
  const after = velocityOf(world.blobs[0]);
  return { x: (after.x - before.x) / DT, y: (after.y - before.y) / DT };
}

/** What the wind of a level adds to a blob's fall through still air, m/s². */
function pushOn(level, x, y, size = 1, moving = [0, 0]) {
  const windy = changeIn(level, x, y, size, moving);
  const still = changeIn(STILL, x, y, size, moving);
  return { x: windy.x - still.x, y: windy.y - still.y };
}

test('the wind pushes a single that stands wholly in it by its own number', () => {
  const push = pushOn(UPDRAFT, 10, 2.5);
  assert.ok(Math.abs(push.y - 18) < 0.4, `${push.y.toFixed(2)} m/s²`);
  assert.ok(Math.abs(push.x) < 0.05);
});

test('it presses as hard on a grown blob, which is heavier: twice the body, half the push', () => {
  const wide = flatWith([{ kind: 'wind', x: 10, width: 8, height: 9, blow: [0, 18] }]);
  for (const size of [2, 3, 6]) {
    const push = pushOn(wide, 10, 4.5, size);
    assert.ok(Math.abs(push.y - 18 / size) < 0.4, `size ${size}: ${push.y.toFixed(2)} m/s²`);
  }
});

test('a blob that is only partly in the wind feels only that part; one outside feels none', () => {
  const half = pushOn(UPDRAFT, 11.5, 2.5).y;
  assert.ok(half > 6 && half < 12, `half in: ${half.toFixed(2)} m/s²`);
  assert.ok(Math.abs(pushOn(UPDRAFT, 13, 2.5).y) < 0.3, 'beside it');
  assert.ok(Math.abs(pushOn(UPDRAFT, 10, 6.2).y) < 0.3, 'above it');
});

test('a blob that goes with the wind at the wind\'s own speed feels nothing, one that goes against it feels more', () => {
  assert.ok(Math.abs(pushOn(UPDRAFT, 10, 2.5, 1, [0, WIND_SPEED]).y) < 0.5);
  assert.ok(pushOn(UPDRAFT, 10, 2.5, 1, [0, -WIND_SPEED / 2]).y > 18 * 1.4);
});

test('a single is carried up an updraft and hangs near its top; a blob of three stays on the ground', () => {
  const single = worldWith(UPDRAFT, [[10, 1]]);
  hold(single, 'none', 7);
  const height = bottomOf(single.blobs[0]);
  assert.ok(height > 3.6 && height < 5, `a single hangs ${height.toFixed(2)} m up in a draught 5 m high`);
  assert.ok(Math.abs(velocityOf(single.blobs[0]).y) < 0.3, 'at rest there');
  const grown = worldWith(UPDRAFT, [[10, 3]]);
  hold(grown, 'none', 4);
  assert.ok(bottomOf(grown.blobs[0]) < 0.05);
});

test('a blob of two is too heavy to rise, but falls through the draught slowly', () => {
  const fallOf = (level) => {
    const world = worldWithBlobInAir(level, 10, 4.5 + radiusOf(2), 2);
    hold(world, 'none', 0.8);
    return -velocityOf(world.blobs[0]).y;
  };
  const inWind = fallOf(UPDRAFT);
  const inStillAir = fallOf(STILL);
  assert.ok(inWind > 0.2 && inWind < 2.5, `${inWind.toFixed(2)} m/s in the wind`);
  assert.ok(inStillAir > 6, `${inStillAir.toFixed(2)} m/s without it`);
});

test('a headwind stops a single at full tilt; a grown blob rolls through, the sooner the bigger', () => {
  const after = (size, level = HEADWIND) => {
    const world = worldWith(level, [[6, size]]);
    hold(world, 'right', 9);
    return centreOf(world.blobs[0]).x;
  };
  assert.ok(after(1) < 22, `a single got to x ${after(1).toFixed(1)}`);
  assert.ok(after(3) > 30, `a blob of three got to x ${after(3).toFixed(1)}`);
  assert.ok(after(6) > after(3));
  const gale = flatWith([{ kind: 'wind', x: 22, width: 8, height: 5, blow: [-12, 0] }]);
  assert.ok(after(2, gale) < 23, 'a harder wind stops a blob of two as well');
  assert.ok(after(4, gale) > 30);
});

test('a wind is placed above the ground at its x, or at a height of its own where there is no ground', () => {
  const level = levelOf({
    ground: [[[0, 9], [0, 2], [10, 2]], [[20, 2], [30, 2], [30, 9]]],
    things: [{ kind: 'wind', x: 5, above: 1, width: 2, height: 3, blow: [0, 18] }, { kind: 'wind', x: 15, y: -1, width: 8, height: 5, blow: [3, 4] }],
  });
  const [onGround, overPit] = worldWith(level, [[2, 1]]).things;
  assert.equal(onGround.y, 3);
  assert.equal(overPit.y, -1);
  assert.deepEqual([overPit.dx, overPit.dy, overPit.strength].map((n) => Number(n.toFixed(6))), [0.6, 0.8, 5]);
});

test('the same meeting ends the same way every time', () => {
  const run = () => {
    const world = worldWith(UPDRAFT, [[6, 1]]);
    hold(world, 'right', 3);
    return centreOf(world.blobs[0]);
  };
  assert.deepEqual(run(), run());
});
