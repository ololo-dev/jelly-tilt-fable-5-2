import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blobCentre } from '../src/core/blob.js';
import { gravityFor } from '../src/core/lean.js';
import { level1 } from '../src/core/levels/level1.js';
import { createWorld } from '../src/core/world.js';
import { createCamera, createView, enterWorld, followBlob, joltOffset, pixelsPerMetre, toScreen } from '../src/ui/camera.js';
import { bump, fakeCanvas, flatLevel, NONE, placeBlob, RIGHT, run, BOTH } from './helpers.js';

const WIDE = [1280, 720];
const PHONE = [390, 844];

function leaningView(lean, size = WIDE) {
  const world = createWorld(level1);
  world.lean = lean;
  return createView(...size, createCamera(world), world);
}

test('the blob is in view on a wide screen and on a phone, level or leaning', () => {
  for (const size of [WIDE, PHONE, [844, 390]]) {
    for (const lean of [-1, 0, 1]) {
      const world = createWorld(level1);
      world.lean = lean;
      const centre = blobCentre(world.blobs[0]);
      const spot = toScreen(createView(...size, createCamera(world), world), centre.x, centre.y);
      assert.ok(spot.x > 60 && spot.x < size[0] - 60 && spot.y > 60 && spot.y < size[1] - 60);
    }
  }
});

test('down on the screen is where gravity pulls, at every tilt', () => {
  for (const lean of [-1, -0.4, 0, 0.7, 1]) {
    const view = leaningView(lean);
    const pull = gravityFor(lean);
    const from = toScreen(view, 10, 5);
    const to = toScreen(view, 10 + pull.x, 5 + pull.y);
    assert.ok(Math.abs(to.x - from.x) < 1e-6, `gravity drifts sideways at lean ${lean}`);
    assert.ok(to.y > from.y);
  }
});

test('tilting right draws the right side of the level lower', () => {
  const level = leaningView(0);
  const leaning = leaningView(1);
  assert.equal(toScreen(level, 40, 2).y, toScreen(level, 3, 2).y);
  assert.ok(toScreen(leaning, 40, 2).y > toScreen(leaning, 3, 2).y);
  assert.ok(Math.abs(leaning.angle - Math.PI / 6) < 1e-9);
});

test('the canvas is put into the same frame as toScreen', () => {
  const view = leaningView(0.5);
  const canvas = fakeCanvas();
  enterWorld(canvas.ctx, view);
  assert.deepEqual(canvas.calls.map((call) => call[0]), ['translate', 'rotate', 'scale', 'translate']);
  assert.deepEqual(canvas.calls[1], ['rotate', view.angle]);
  assert.deepEqual(canvas.calls[2], ['scale', view.scale, -view.scale]);
});

test('a phone gets a closer view than a wide screen, within limits', () => {
  assert.ok(pixelsPerMetre(...PHONE) < pixelsPerMetre(...WIDE));
  assert.equal(pixelsPerMetre(200, 200), 36);
  assert.equal(pixelsPerMetre(4000, 3000), 90);
});

test('the camera eases after the blob', () => {
  const world = createWorld(flatLevel());
  const camera = createCamera(world);
  placeBlob(world, 20, 2.5);
  followBlob(camera, world, 0.1);
  assert.ok(camera.x > 3 && camera.x < 20);
  followBlob(camera, world, 5);
  assert.ok(Math.abs(camera.x - 20) < 0.01);
});

test('charging sinks the world; letting go kicks it up and it settles', () => {
  const world = createWorld(flatLevel());
  assert.equal(joltOffset(world), 0);
  run(world, BOTH, 0.5);
  const sunk = joltOffset(world);
  assert.ok(sunk > 0);
  bump(world, 0);
  assert.ok(joltOffset(world) > 0 && joltOffset(world) < sunk); // it starts from where it sank
  let highest = 0;
  for (let i = 0; i < 30; i++) highest = Math.min(highest, (run(world, NONE, 1 / 120), joltOffset(world)));
  assert.ok(highest < -5);
  run(world, RIGHT, 2);
  assert.ok(Math.abs(joltOffset(world)) < 0.01);
});

test('a calm view neither leans with the world nor jolts on a bump', () => {
  const world = createWorld(flatLevel());
  run(world, BOTH, 0.5);
  run(world, RIGHT, 0.4);
  const [lively, calm] = [false, true].map((less) => createView(...WIDE, createCamera(world), world, less));
  assert.ok(lively.angle > 0.3 && lively.focus.y !== calm.focus.y);
  const still = createWorld(flatLevel());
  assert.deepEqual([calm.angle, calm.focus.y, calm.scale], [0, createView(...WIDE, createCamera(still), still).focus.y, lively.scale]);
});
