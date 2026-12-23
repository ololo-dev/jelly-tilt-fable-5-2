import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeWorld } from '../src/rules/world.js';
import { makeActor, updateActor } from '../src/view/actor.js';
import { drawBlob } from '../src/view/blobArt.js';
import { followWorld, makeCamera, project, resizeCamera } from '../src/view/camera.js';
import { PALETTE } from '../src/view/palette.js';
import { drawView, updateView } from '../src/view/renderer.js';
import { centreOf, hold, LEVEL_1 } from './helpers/drive.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';
import { viewOf } from './helpers/watch.js';

function draw(world, face = makeActor().face, time = 0) {
  const camera = makeCamera();
  resizeCamera(camera, 1280, 720);
  followWorld(camera, world, 1 / 60);
  const ctx = fakeContext();
  drawBlob(ctx, camera, world.level.terrain, world.blobs[0], face, time);
  return { ctx, camera };
}

const pathPoints = (ctx) => ctx.calls.filter((call) => call.name === 'lineTo' || call.name === 'moveTo').map((call) => call.args);

test('the body is drawn through the ring of the soft body: what is seen is what the ground touches', () => {
  const world = makeWorld(LEVEL_1);
  const { ctx, camera } = draw(world);
  const blob = world.blobs[0];
  const lowestOnScreen = Math.max(...Array.from({ length: blob.n }, (_, i) => project(camera, blob.x[i], blob.y[i])[1]));
  const firstFill = ctx.calls.findIndex((call) => call.name === 'clip');
  const body = pathPoints({ calls: ctx.calls.slice(0, firstFill) }).slice(-72);
  assert.equal(body.length, 72, 'three drawn points per point of the ring');
  const lowestDrawn = Math.max(...body.map(([, y]) => y));
  assert.ok(Math.abs(lowestDrawn - lowestOnScreen) < 1.5, 'the flat bottom of the drawing is the ring on the floor');
  const widthDrawn = Math.max(...body.map(([x]) => x)) - Math.min(...body.map(([x]) => x));
  assert.ok(widthDrawn > camera.scale * 1.02, 'a resting blob is drawn wider than a metre: flattened');
});

test('a squashed ring is drawn squashed, a round one round', () => {
  const world = makeWorld(LEVEL_1);
  const heightDrawn = () => {
    const { ctx } = draw(world);
    const clip = ctx.calls.findIndex((call) => call.name === 'clip');
    const body = pathPoints({ calls: ctx.calls.slice(0, clip) }).slice(-72);
    return Math.max(...body.map(([, y]) => y)) - Math.min(...body.map(([, y]) => y));
  };
  const resting = heightDrawn();
  hold(world, 'both', 0.5);
  hold(world, 'none', 0.45);
  const flying = heightDrawn();
  assert.ok(flying > resting * 1.06, `flying ${flying} px tall, resting ${resting} px`);
});

test('the blob wears its own colours: body, shade, light, ink, and a white of the eye', () => {
  const world = makeWorld(LEVEL_1);
  const used = new Set();
  const camera = makeCamera();
  resizeCamera(camera, 1280, 720);
  followWorld(camera, world, 1 / 60);
  const ctx = new Proxy(fakeContext(), {
    set(target, name, value) {
      if (name === 'fillStyle' || name === 'strokeStyle') used.add(value);
      target[name] = value;
      return true;
    },
  });
  drawBlob(ctx, camera, world.level.terrain, world.blobs[0], makeActor().face, 0);
  for (const colour of ['blob', 'blobShade', 'blobLight', 'blobShine', 'ink', 'eye']) {
    assert.ok(used.has(PALETTE[colour]), `${colour} is used`);
  }
  assert.equal(countCalls(ctx, 'save'), countCalls(ctx, 'restore'));
  assert.equal(ctx.globalAlpha, 1);
});

test('the face stays upright on the screen however the world leans', () => {
  const world = makeWorld(LEVEL_1);
  hold(world, 'left', 0.5);
  const actor = makeActor();
  actor.face.lean = 0;
  const { ctx } = draw(world, actor.face);
  const rotations = ctx.calls.filter((call) => call.name === 'rotate').map((call) => call.args[0]);
  assert.deepEqual(rotations, [0], 'the only rotation is the lean of the face itself');
});

test('the face sits inside the body, near its centre', () => {
  const world = makeWorld(LEVEL_1);
  const { ctx, camera } = draw(world);
  const c = centreOf(world.blobs[0]);
  const [cx, cy] = project(camera, c.x, c.y);
  const [fx, fy] = ctx.calls.find((call) => call.name === 'translate').args;
  assert.ok(Math.hypot(fx - cx, fy - cy) < camera.scale * 0.15);
});

test('open eyes are ovals with pupils; shut eyes are single curves', () => {
  const world = makeWorld(LEVEL_1);
  const open = draw(world, { ...makeActor().face, eye: 1 }).ctx;
  const shut = draw(world, { ...makeActor().face, eye: 0 }).ctx;
  assert.ok(countCalls(open, 'ellipse') - countCalls(shut, 'ellipse') >= 4);
  assert.equal(countCalls(shut, 'quadraticCurveTo') - countCalls(open, 'quadraticCurveTo'), 2);
});

test('the mouth is a line when closed, an "o" when surprised and a grin with a tongue when happy', () => {
  const world = makeWorld(LEVEL_1);
  const face = makeActor().face;
  const closed = draw(world, { ...face, mouth: 0, smile: 0.7 }).ctx;
  const surprised = draw(world, { ...face, mouth: 1, smile: 0 }).ctx;
  const grin = draw(world, { ...face, mouth: 1, smile: 1 }).ctx;
  assert.equal(countCalls(closed, 'bezierCurveTo'), 0);
  assert.equal(countCalls(surprised, 'ellipse') - countCalls(closed, 'ellipse'), 1);
  assert.equal(countCalls(grin, 'bezierCurveTo'), 1);
  assert.equal(countCalls(grin, 'ellipse') - countCalls(closed, 'ellipse'), 1, 'the tongue');
});

test('the contour is held for a moment and then redrawn, like a drawing on threes', () => {
  const world = makeWorld(LEVEL_1);
  const contour = (time) => JSON.stringify(pathPoints(draw(world, makeActor().face, time).ctx));
  assert.equal(contour(0.01), contour(0.1), 'the same drawing within an eighth of a second');
  assert.notEqual(contour(0.01), contour(0.2), 'a new drawing after it');
});

test('high in the air the blob casts no shadow on the ground', () => {
  const world = makeWorld(LEVEL_1);
  const grounded = countCalls(draw(world).ctx, 'ellipse');
  for (let i = 0; i <= world.blobs[0].n; i++) world.blobs[0].y[i] += 4;
  assert.equal(grounded - countCalls(draw(world).ctx, 'ellipse'), 1);
});

test('the face follows the acting: updateActor feeds drawBlob', () => {
  const world = makeWorld(LEVEL_1);
  const actor = makeActor();
  hold(world, 'both', 0.3);
  for (let i = 0; i < 20; i++) updateActor(actor, world, world.blobs[0], 1 / 60);
  const { ctx } = draw(world, actor.face);
  assert.ok(countCalls(ctx, 'fill') > 5);
});

test('a blob out of view is pointed at from the edge of the screen', () => {
  const world = makeWorld(LEVEL_1);
  const view = viewOf();
  updateView(view, world, 1 / 60);
  drawView(fakeContext(), view, world);
  assert.equal(view.pointed, 0);
  const far = makeWorld(LEVEL_1).blobs[0];
  for (let i = 0; i <= far.n; i++) far.x[i] += 40;
  world.blobs.push({ ...far, id: 77 });
  drawView(fakeContext(), view, world);
  assert.equal(view.pointed, 1);
});
