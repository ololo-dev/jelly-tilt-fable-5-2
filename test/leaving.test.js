import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeWorld } from '../src/rules/world.js';
import { keepShapes, updateLeaving } from '../src/view/leaving.js';
import { drawView, updateView } from '../src/view/renderer.js';
import { actorOf, makeView } from '../src/view/view.js';
import { LEVEL_1, LEVEL_2 } from './helpers/drive.js';
import { fakeContext } from './helpers/fakePage.js';
import { numbersOf, watched } from './helpers/watch.js';

test('a blob that comes home is drawn in to the flag and counted by its size', () => {
  const { world, view } = watched(LEVEL_2, 30, (w) => w.arrived > 0);
  assert.equal(view.leaving.length, 1);
  assert.ok(numbersOf(view).includes('+6'));
  const ctx = fakeContext();
  drawView(ctx, view, world);
  const { flag } = world.level;
  for (let frame = 0; frame < 20; frame++) updateView(view, world, 1 / 60);
  const [leaver] = view.leaving;
  assert.ok(leaver.blob.fill < leaver.from.fill * 0.6, 'it shrinks');
  assert.ok(Math.abs(leaver.blob.x[0] - flag.x) < Math.abs(leaver.from.x[0] - flag.x), 'toward the pole');
  for (let frame = 0; frame < 20; frame++) updateView(view, world, 1 / 60);
  assert.equal(view.leaving.length, 0, 'and is gone');
});

test('the shape of every blob is remembered as a copy; the face and the shape of one that is gone are forgotten', () => {
  const world = makeWorld(LEVEL_1);
  const view = makeView(LEVEL_1);
  const [blob] = world.blobs;
  actorOf(view, blob);
  keepShapes(view, world);
  const shape = view.shapes.get(blob.id);
  assert.deepEqual(shape.x, blob.x);
  assert.notEqual(shape.x, blob.x, 'a copy: the world\'s own points are not kept');
  const before = blob.x[0];
  shape.x[0] += 5;
  assert.equal(blob.x[0], before, 'and changing it does not change the world');
  world.blobs.length = 0;
  keepShapes(view, world);
  assert.deepEqual([view.shapes.size, view.actors.size], [0, 0]);
});

test('a leaver is drawn in for under half a second, however slow the page', () => {
  const view = makeView(LEVEL_1);
  const shape = { n: 2, size: 1, radius: 0.5, fill: 1, x: [10, 11, 10], y: [3, 3, 3] };
  view.leaving.push({ from: shape, blob: { ...shape, x: shape.x.slice(), y: shape.y.slice() }, age: 0 });
  updateLeaving(view, { x: 20, y: 2 }, 0.2);
  assert.equal(view.leaving.length, 1);
  assert.ok(view.leaving[0].blob.x[0] > 10 && view.leaving[0].blob.x[0] < 20, 'on its way to the pole');
  assert.deepEqual(shape.x, [10, 11, 10], 'the remembered shape is left as it was');
  updateLeaving(view, { x: 20, y: 2 }, 0.3);
  assert.equal(view.leaving.length, 0);
});
