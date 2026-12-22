import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blobCentre, createBlob, isInside, shove } from '../src/core/blob.js';
import { STEP_SECONDS } from '../src/core/constants.js';
import { burst, join, stepCrowd } from '../src/core/crowd.js';
import { DOWN, floor, span } from './helpers.js';


function steps(blobs, count, gravity = DOWN) {
  let touching = [];
  for (let i = 0; i < count; i++) touching = stepCrowd(blobs, floor, gravity, STEP_SECONDS);
  return touching;
}

function overlaps(a, b) {
  const centre = blobCentre(a);
  return isInside(b, centre.x, centre.y);
}

test('a single does not burst: it is itself', () => {
  const blob = createBlob(0, 5);
  assert.deepEqual(burst(blob), [blob]);
});

test('a blob bursts into as many singles as its size, where it was, moving as it moved', () => {
  const blob = createBlob(3, 5, 5);
  shove(blob, 2, -1);
  const singles = burst(blob);
  assert.equal(singles.length, 5);
  assert.ok(singles.every((single) => single.size === 1));
  const centres = singles.map(blobCentre);
  assert.ok(Math.abs(centres.reduce((sum, centre) => sum + centre.x, 0) / 5 - 3) < 1e-9);
  assert.ok(centres.every((centre) => Math.abs(centre.vx - 2) < 1e-9 && Math.abs(centre.vy + 1) < 1e-9));
});

/** No blob of the list sits inside another. */
function assertApart(blobs) {
  for (const a of blobs) {
    for (const b of blobs) assert.ok(a === b || !overlaps(a, b));
  }
}

test('the singles of a burst start small inside the old body and do not sit inside one another', () => {
  const singles = burst(createBlob(0, 5, 7));
  assert.ok(singles.every((single) => span(single, 'x') < 0.75));
  assertApart(singles);
});

test('after a burst the singles swell to 1 m each and push apart', () => {
  const singles = burst(createBlob(0, 1.1, 4));
  steps(singles, 240);
  assert.ok(singles.every((single) => Math.abs(single.scale - 1) < 1e-9));
  const xs = singles.map((single) => blobCentre(single).x).sort((a, b) => a - b);
  assert.ok(xs.at(-1) - xs[0] > 1.5, `only spread over ${xs.at(-1) - xs[0]}`);
  assertApart(singles);
});

test('blobs that meet are reported as touching; blobs apart are not', () => {
  const together = [createBlob(0, 0.5), createBlob(0.9, 0.5)];
  assert.deepEqual(steps(together, 1), [together]);
  const apart = [createBlob(0, 0.5), createBlob(3, 0.5)];
  assert.deepEqual(steps(apart, 60), []);
});

test('one blob does not pass through another: a single dropped on a grown blob stays on top', () => {
  const big = createBlob(0, 1, 4);
  const small = createBlob(0.2, 3.2);
  const blobs = [big, small];
  for (let i = 0; i < 90; i++) {
    steps(blobs, 1);
    assert.ok(!overlaps(small, big));
  }
  assert.ok(blobCentre(small).y > blobCentre(big).y + 0.8);
});

test('the heavier blob gives way less', () => {
  const big = createBlob(0, 1, 9);
  const small = createBlob(2.2, 0.5);
  shove(small, -4, 0);
  shove(big, 0, 0);
  steps([big, small], 40, { x: 0, y: 0 });
  assert.ok(Math.abs(blobCentre(big).vx) < 1);
  assert.ok(blobCentre(small).vx > -4);
});

test('joining adds the sizes up and keeps the momentum of the two', () => {
  const a = createBlob(0, 5, 3);
  const b = createBlob(1, 5, 1);
  shove(b, 4, 0);
  join(a, b);
  assert.equal(a.size, 4);
  assert.ok(Math.abs(blobCentre(a).vx - 1) < 1e-9);
});
