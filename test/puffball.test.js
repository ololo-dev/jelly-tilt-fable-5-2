import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../src/rules/constants.js';
import { isGrounded, radiusOf } from '../src/rules/softbody.js';

import { domeAt, PUFFBALL_HEIGHT } from '../src/rules/things/puffball.js';
import { bottomOf, centreOf, flatWith, hold, velocityOf, worldWith, worldWithBlobInAir } from './helpers/drive.js';

const LEVEL = flatWith([{ kind: 'puffball', x: 10, width: 2.4, lift: 4 }]);

/** Drops a blob on the puffball and returns how high its underside got on each bounce. */
function bounces(size, drop, seconds = 12, level = LEVEL) {
  const world = worldWithBlobInAir(level, 10, PUFFBALL_HEIGHT + radiusOf(size) + drop, size);
  const tops = [];
  let rising = false;
  for (let i = 0; i < seconds / DT; i++) {
    hold(world, 'none', DT);
    const up = velocityOf(world.blobs[0]).y > 0;
    if (rising && !up) tops.push(bottomOf(world.blobs[0]));
    rising = up;
  }
  return tops;
}

test('a puffball is a dome: highest in the middle, down to the ground at its rim, nothing beside it', () => {
  const [thing] = worldWith(LEVEL, [[3, 1]]).things;
  assert.equal(domeAt(thing, 10), PUFFBALL_HEIGHT);
  assert.ok(domeAt(thing, 10.6) < PUFFBALL_HEIGHT && domeAt(thing, 10.6) > 0);
  assert.ok(Math.abs(domeAt(thing, 11.19)) < 0.01);
  assert.equal(domeAt(thing, 11.3), -Infinity);
});

test('a blob that comes down on it is thrown back up higher than it fell', () => {
  const tops = bounces(1, 0.5);
  assert.ok(tops[0] > PUFFBALL_HEIGHT + 0.5 + 0.3, `fell from ${PUFFBALL_HEIGHT + 0.5} m, came back to ${tops[0].toFixed(2)} m`);
});

test('each bounce is higher than the one before, up to the height the puffball throws', () => {
  const tops = bounces(1, 0.3);
  assert.ok(tops[1] > tops[0] + 0.3 && tops[2] > tops[1] + 0.3, tops.slice(0, 4).map((top) => top.toFixed(2)).join(' '));
  const last = tops.slice(-3);
  for (const top of last) assert.ok(top > 3.4 && top < 4.4, `it settles near its lift of 4 m: ${top.toFixed(2)}`);
  assert.ok(Math.abs(last[2] - last[1]) < 0.05, 'and stays there');
});

test('how high it throws is the puffball\'s own number', () => {
  const low = bounces(1, 0.3, 12, flatWith([{ kind: 'puffball', x: 10, width: 2.4, lift: 2 }]));
  assert.ok(low.at(-1) > 1.6 && low.at(-1) < 2.4, `lift 2 throws to ${low.at(-1).toFixed(2)} m`);
});

test('a single and a grown blob are thrown by the same rule: about as high', () => {
  const single = bounces(1, 1.5).at(-1);
  for (const size of [2, 4]) {
    const grown = bounces(size, 1.5).at(-1);
    assert.ok(Math.abs(grown - single) < 0.6, `size ${size} reaches ${grown.toFixed(2)} m, a single ${single.toFixed(2)} m`);
  }
});

test('the same fall ends the same way every time', () => {
  assert.deepEqual(bounces(2, 1, 4), bounces(2, 1, 4));
});

test('a harder fall presses the cushion deeper and flattens the blob', () => {
  const pressOf = (drop) => {
    const world = worldWithBlobInAir(LEVEL, 10, PUFFBALL_HEIGHT + 0.5 + drop);
    let press = 0;
    let flattest = 9;
    for (let i = 0; i < 1.2 / DT; i++) {
      hold(world, 'none', DT);
      press = Math.max(press, world.things[0].press);
      const ys = world.blobs[0].y.subarray(0, 24);
      flattest = Math.min(flattest, Math.max(...ys) - Math.min(...ys));
    }
    return { press, flattest };
  };
  const soft = pressOf(0.3);
  const hard = pressOf(2.5);
  assert.ok(hard.press > soft.press + 0.05, `${soft.press.toFixed(2)} against ${hard.press.toFixed(2)}`);
  assert.ok(hard.flattest < 0.93, `the blob is squashed to ${hard.flattest.toFixed(2)} m`);
});

test('it tells the world of every throw, and how fast it was', () => {
  const world = worldWithBlobInAir(LEVEL, 10, 2);
  const events = hold(world, 'none', 3).filter((event) => event.type === 'bounce');
  assert.ok(events.length >= 2);
  assert.ok(events[1].speed > events[0].speed);
  assert.deepEqual([events[0].x, events[0].y], [10, PUFFBALL_HEIGHT]);
});

test('beside the puffball the ground is plain ground', () => {
  const world = worldWith(LEVEL, [[13, 1]]);
  const events = hold(world, 'none', 2);
  assert.equal(events.some((event) => event.type === 'bounce'), false);
  assert.ok(Math.abs(centreOf(world.blobs[0]).x - 13) < 0.05 && isGrounded(world.blobs[0]));
});

test('a blob in the cushion stands on something: a bump throws it', () => {
  const world = worldWithBlobInAir(LEVEL, 10, 2.4);
  // Charge while it falls, let go when it is deep in the cushion and still coming down.
  while (world.things[0].press < 0.15) hold(world, 'both', DT);
  const events = hold(world, 'none', DT);
  const bump = events.find((event) => event.type === 'bump');
  assert.deepEqual(bump.thrown, [world.blobs[0].id]);
  assert.ok(velocityOf(world.blobs[0]).y > 2, 'and up it goes');
});
