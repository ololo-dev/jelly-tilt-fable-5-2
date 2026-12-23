import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVEL_1, LEVEL_2 } from './helpers/drive.js';
import { makeBlob } from '../src/rules/softbody.js';
import { inputAt } from '../src/rules/walkthrough.js';
import { gravityOf, makeWorld, stepWorld } from '../src/rules/world.js';
import {
  enterWorld, followWorld, joltCamera, makeCamera, project, resetCamera, resizeCamera, visibleSpan,
} from '../src/view/camera.js';
import { centreOf, hold } from './helpers/drive.js';
import { fakeContext } from './helpers/fakePage.js';

function cameraOn(world, width = 1280, height = 720) {
  const camera = makeCamera();
  resizeCamera(camera, width, height);
  followWorld(camera, world, 1 / 60);
  return camera;
}

test('the blob is in view from the first frame, below the middle of the screen', () => {
  const world = makeWorld(LEVEL_1);
  const camera = cameraOn(world);
  const c = centreOf(world.blobs[0]);
  const [x, y] = project(camera, c.x, c.y);
  assert.ok(Math.abs(x - 640) < 1);
  assert.ok(y > 360 && y < 520, `y ${y}`);
});

test('the picture leans with the world: down on the screen is where gravity pulls', () => {
  for (const side of ['right', 'left']) {
    const world = makeWorld(LEVEL_1);
    hold(world, side, 0.5);
    const camera = cameraOn(world);
    const g = gravityOf(world);
    const c = centreOf(world.blobs[0]);
    const [x0, y0] = project(camera, c.x, c.y);
    const [x1, y1] = project(camera, c.x + g.x, c.y + g.y);
    assert.ok(Math.abs(x1 - x0) < 1e-6, `gravity runs straight down the screen when tilted ${side}`);
    assert.ok(y1 > y0);
  }
});

test('with the right side held, the right side of the level is lower on the screen', () => {
  const world = makeWorld(LEVEL_1);
  hold(world, 'right', 0.5);
  const camera = cameraOn(world);
  const left = project(camera, 1, 2);
  const right = project(camera, 7, 2);
  assert.ok(right[1] > left[1] + 100);
  const slope = Math.atan2(right[1] - left[1], right[0] - left[0]);
  assert.ok(Math.abs(slope - Math.PI / 6) < 1e-9, 'by the full 30 degrees');
});

// Plays a level's walkthrough with a camera on it and returns the first blob seen off the screen.
function firstOutOfView(level, width, height) {
  const world = makeWorld(level);
  const camera = makeCamera();
  resizeCamera(camera, width, height);
  while (!world.finished) {
    for (let i = 0; i < 4; i++) stepWorld(world, inputAt(level.walkthrough, world.steps));
    followWorld(camera, world, 1 / 60);
    const lost = world.blobs.map((blob) => project(camera, centreOf(blob).x, centreOf(blob).y))
      .find(([x, y]) => x < 0 || x > width || y < 0 || y > height);
    if (lost) return `blob at ${lost.map(Math.round)} on a ${width}x${height} screen, step ${world.steps}`;
  }
  return null;
}

test('every blob stays in view through the whole of both levels, split or gathered', () => {
  for (const level of [LEVEL_1, LEVEL_2]) {
    for (const [width, height] of [[1280, 720], [375, 667], [667, 375]]) {
      assert.equal(firstOutOfView(level, width, height), null, `level ${level.id}`);
    }
  }
});

test('the camera backs off to keep several blobs in view, and for a grown one', () => {
  const world = makeWorld(LEVEL_2);
  const camera = makeCamera();
  resizeCamera(camera, 375, 667);
  followWorld(camera, world, 1 / 60);
  assert.equal(camera.scale, camera.fullScale, 'one single fills the view');
  world.blobs.push(makeBlob(centreOf(world.blobs[0]).x + 9, 2.5));
  camera.fresh = true;
  followWorld(camera, world, 1 / 60);
  assert.ok(camera.scale < camera.fullScale * 0.7, 'two blobs nine metres apart');
  assert.ok(camera.scale >= camera.fullScale * 0.45, 'but never smaller than this');
  for (const blob of world.blobs) {
    const [x] = project(camera, centreOf(blob).x, 2);
    assert.ok(x > 0 && x < 375);
  }
});

test('with no blob left the camera stays where it was', () => {
  const world = makeWorld(LEVEL_1);
  const camera = makeCamera();
  resizeCamera(camera, 800, 450);
  followWorld(camera, world, 1 / 60);
  const { x, y } = camera;
  world.blobs.length = 0;
  followWorld(camera, world, 1 / 60);
  assert.deepEqual([camera.x, camera.y], [x, y]);
});

test('the scale fits the screen: a blob is about as big on a phone as it needs to be', () => {
  const wide = makeCamera();
  resizeCamera(wide, 1280, 720);
  const narrow = makeCamera();
  resizeCamera(narrow, 375, 667);
  assert.ok(wide.scale > 80 && wide.scale < 100);
  assert.ok(narrow.scale > 40, `a blob is ${narrow.scale} px across on a narrow screen`);
});

test('the canvas transform and project() agree', () => {
  const world = makeWorld(LEVEL_1);
  hold(world, 'right', 0.3);
  const camera = cameraOn(world);
  const ctx = fakeContext();
  enterWorld(ctx, camera);
  // Replay the recorded transform on a point by hand.
  let [x, y] = [7, 3];
  for (const call of ctx.calls.toReversed()) {
    const [a, b] = call.args;
    if (call.name === 'translate') [x, y] = [x + a, y + b];
    if (call.name === 'scale') [x, y] = [x * a, y * b];
    if (call.name === 'rotate') [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  }
  const [px, py] = project(camera, 7, 3);
  assert.ok(Math.abs(px - x) < 1e-9 && Math.abs(py - y) < 1e-9);
});

test('far layers slide by more slowly', () => {
  const camera = makeCamera();
  resizeCamera(camera, 1280, 720);
  camera.x = 10;
  const near = project(camera, 10, 0)[0];
  const far = project(camera, 10, 0, 0.2)[0];
  camera.x = 20;
  assert.equal(project(camera, 10, 0)[0] - near, -10 * camera.scale);
  assert.ok(Math.abs(project(camera, 10, 0, 0.2)[0] - far + 2 * camera.scale) < 1e-9);
});

test('the visible span covers the screen however the world leans', () => {
  const camera = makeCamera();
  resizeCamera(camera, 1280, 720);
  camera.x = 20;
  const span = visibleSpan(camera);
  for (const tilt of [-Math.PI / 6, 0, Math.PI / 6]) {
    camera.tilt = tilt;
    assert.ok(project(camera, span.min, 0)[0] ** 2 + project(camera, span.min, 0)[1] ** 2 > 0);
    const dx = (span.max - camera.x) * camera.scale;
    assert.ok(dx >= Math.hypot(640, 0.58 * 720) - 1e-9);
  }
});

test('charging sinks the world a little; a bump makes it hop and settle within a quarter second', () => {
  const world = makeWorld(LEVEL_1);
  const camera = cameraOn(world);
  hold(world, 'both', 0.5);
  for (let i = 0; i < 30; i++) followWorld(camera, world, 1 / 60);
  assert.ok(camera.lift < -0.1 && camera.lift > -0.25, `sunk by ${camera.lift}`);
  hold(world, 'none', 1 / 240);
  joltCamera(camera, 1);
  let highest = -Infinity;
  for (let i = 0; i < 15; i++) {
    followWorld(camera, world, 1 / 60);
    highest = Math.max(highest, camera.lift);
  }
  assert.ok(highest > 0.02, `hopped to ${highest}`);
  assert.ok(Math.abs(camera.lift) < 0.02, 'and came to rest');
});

test('a reset camera jumps to the blob instead of gliding there', () => {
  const world = makeWorld(LEVEL_1);
  const camera = cameraOn(world);
  camera.x = 40;
  followWorld(camera, world, 1 / 60);
  assert.ok(camera.x > 30, 'it glides');
  resetCamera(camera);
  followWorld(camera, world, 1 / 60);
  assert.ok(Math.abs(camera.x - 3) < 0.01);
  assert.equal(camera.lift, 0);
});

test('with less motion the picture stays upright and does not hop, but still follows the blob', () => {
  const world = makeWorld(LEVEL_1);
  world.tilt = 0.5;
  world.charge = 1;
  const camera = makeCamera();
  resizeCamera(camera, 1280, 720);
  camera.calm = true;
  joltCamera(camera, 1);
  for (let i = 0; i < 30; i++) followWorld(camera, world, 1 / 60);
  assert.deepEqual([camera.tilt, camera.lift, camera.liftSpeed], [0, 0, 0]);
  assert.ok(Math.abs(camera.x - 3) < 0.5, 'the blob is still in the middle');
  camera.calm = false;
  for (let i = 0; i < 30; i++) followWorld(camera, world, 1 / 60);
  assert.equal(camera.tilt, 0.5);
  assert.ok(camera.lift < 0, 'and with full motion it leans and sinks under the charge again');
});
