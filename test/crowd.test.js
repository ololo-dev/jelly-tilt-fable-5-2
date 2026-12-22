import assert from 'node:assert/strict';
import { test } from 'node:test';
import { burst, collideBlobs, isInside, join, nearestOnSkin, stepBlobs } from '../src/rules/crowd.js';
import { areaOf, centreOf, makeBlob, radiusOf, restAreaOf, velocityOf } from '../src/rules/softbody.js';
import { makeTerrain } from '../src/rules/terrain.js';
import { moveTo, sizeOf } from './helpers/drive.js';

const DT = 1 / 240;
const floor = makeTerrain([[{ x: -50, y: 20 }, { x: -50, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 20 }]]);

function run(blobs, seconds, gx = 0, gy = -10, terrain = floor) {
  const touched = new Set();
  for (let i = 0; i < seconds / DT; i++) {
    for (const [a, b] of stepBlobs(blobs, terrain, gx, gy, DT)) touched.add(`${a}:${b}`);
  }
  return touched;
}

const distance = (a, b) => Math.hypot(centreOf(a).x - centreOf(b).x, centreOf(a).y - centreOf(b).y);

test('a point is inside a blob or it is not; the nearest skin is found from either side', () => {
  const blob = makeBlob(0, 0);
  assert.equal(isInside(blob, 0.1, 0.2), true);
  assert.equal(isInside(blob, 0.6, 0), false);
  const out = nearestOnSkin(blob, 2, 0);
  assert.ok(Math.abs(out.distance - 1.5) < 0.01 && Math.abs(out.x - 0.5) < 0.01);
  const within = nearestOnSkin(blob, 0.4, 0);
  assert.ok(Math.abs(within.distance - 0.1) < 0.01);
});

test('two singles that overlap push apart until they no longer sit inside one another', () => {
  const a = makeBlob(0, 5);
  const b = makeBlob(0.75, 5);
  run([a, b], 2, 0, 0);
  assert.ok(distance(a, b) > 0.93, `centres ${distance(a, b).toFixed(2)} m apart`);
  for (let i = 0; i < a.n; i++) assert.equal(isInside(b, a.x[i], a.y[i]) && nearestOnSkin(b, a.x[i], a.y[i]).distance > 0.02, false);
  assert.ok(Math.abs(velocityOf(a).x + velocityOf(b).x) < 1e-6, 'what one gains the other loses');
});

test('blobs that are apart do not touch; pushed together by the tilt they do', () => {
  const a = makeBlob(-2, 0.5);
  const b = makeBlob(2, 0.5);
  assert.equal(run([a, b], 1).size, 0, 'apart on level ground');
  const wall = makeTerrain([[{ x: 0, y: 20 }, { x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 20 }]]);
  const c = makeBlob(2, 0.5);
  const d = makeBlob(5, 0.5);
  const touched = run([c, d], 4, -5, -8.66, wall);
  assert.deepEqual([...touched], ['0:1']);
  assert.ok(distance(c, d) > 0.8 && distance(c, d) < 1.1, 'side by side against the wall');
});

test('a single resting on a grown blob is carried, not swallowed', () => {
  const big = makeBlob(0, radiusOf(4), 4);
  const small = makeBlob(0.1, 2 * radiusOf(4) + 0.6);
  run([big, small], 3);
  assert.ok(centreOf(small).y > centreOf(big).y + 0.9 || Math.abs(centreOf(small).x) > 1, 'on top, or rolled off');
  assert.ok(areaOf(small) > 0.8 * restAreaOf(small));
});

test('a blob bursts into as many singles as its size, each a metre across once it has filled out', () => {
  for (const size of [2, 3, 6]) {
    const parent = makeBlob(0, radiusOf(size), size);
    run([parent], 1);
    const singles = burst(parent, floor);
    assert.equal(singles.length, size);
    assert.ok(singles.every((single) => single.size === 1 && single.fill < 1), 'born small');
    run(singles, 3);
    for (const single of singles) {
      assert.equal(single.fill, 1);
      const { width } = sizeOf(single);
      assert.ok(width > 0.9 && width < 1.25, `a single is ${width.toFixed(2)} m wide`);
    }
    for (let i = 0; i < size; i++) {
      for (let j = i + 1; j < size; j++) assert.ok(distance(singles[i], singles[j]) > 0.8, 'no two sit inside one another');
    }
  }
});

test('the singles of a burst keep the way the blob was going', () => {
  const parent = makeBlob(0, 6, 4);
  parent.vx.fill(3);
  const singles = burst(parent, floor);
  const mean = singles.reduce((sum, single) => sum + velocityOf(single).x, 0) / 4;
  assert.ok(Math.abs(mean - 3) < 0.4);
});

test('a blob that bursts against the ground leaves no single inside the ground', () => {
  const parent = makeBlob(0, 0.2, 5);
  for (const single of burst(parent, floor)) assert.ok(centreOf(single).y > 0.2);
});

test('two blobs join into one whose size is the sum, where they were and going as they went', () => {
  const a = makeBlob(0, 3, 2);
  const b = makeBlob(1.2, 3, 1);
  a.vx.fill(3);
  const joined = join(a, b);
  assert.equal(joined.size, 3);
  assert.equal(joined.radius, radiusOf(3));
  assert.ok(Math.abs(centreOf(joined).x - 0.4) < 0.25);
  assert.ok(Math.abs(velocityOf(joined).x - 2) < 1e-9, 'two parts at 3 m/s and one at rest');
  const { width, height } = sizeOf(joined);
  assert.ok(width > height * 1.2, 'at first it has the outline of the two together');
  run([joined], 2, 0, 0);
  const round = sizeOf(joined);
  assert.ok(Math.abs(round.width - round.height) < 0.1, 'then it pulls itself round');
  assert.ok(Math.abs(round.width - 2 * radiusOf(3)) < 0.15, `about √3 m across: ${round.width.toFixed(2)}`);
});

test('a blob far from another one is left alone by the collision pass', () => {
  const a = makeBlob(0, 0);
  const b = makeBlob(5, 0);
  moveTo(b, 6, 1);
  const before = Array.from(a.x);
  const touching = new Set();
  collideBlobs([a, b], touching);
  assert.equal(touching.size, 0);
  assert.deepEqual(Array.from(a.x), before);
});
