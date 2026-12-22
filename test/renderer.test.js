import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEP_HZ } from '../src/rules/constants.js';
import { LEVELS } from '../src/rules/levels.js';
import { HOLDS, inputAt } from '../src/rules/walkthrough.js';
import { makeWorld, stepWorld } from '../src/rules/world.js';
import { answerEvents, drawView, makeView, resetView, resizeView, updateView } from '../src/view/renderer.js';
import { PALETTE } from '../src/view/palette.js';
import { centreOf, LEVEL_1, LEVEL_2, worldWithBlobAt } from './helpers/drive.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';

/** Run world and view together the way the page does: steps, answers, then a frame. */
function play(world, view, what, seconds) {
  for (let frame = 0; frame < seconds * 60; frame++) {
    for (let i = 0; i < STEP_HZ / 60; i++) {
      stepWorld(world, HOLDS[what]);
      answerEvents(view, world, world.events);
    }
    updateView(view, world, 1 / 60);
  }
}

function viewOf(width = 1280, height = 720) {
  const view = makeView(LEVEL_1);
  resizeView(view, width, height);
  return view;
}

test('a frame draws sky, far layers, ground, blob and effects, and leaves the canvas balanced', () => {
  const world = makeWorld(LEVEL_1);
  const view = viewOf();
  play(world, view, 'right', 0.5);
  const ctx = fakeContext();
  drawView(ctx, view, world);
  assert.equal(ctx.calls[0].name, 'createLinearGradient', 'the sky comes first');
  assert.equal(countCalls(ctx, 'save'), countCalls(ctx, 'restore'));
  assert.ok(countCalls(ctx, 'fill') > 20 && countCalls(ctx, 'stroke') > 5);
});

test('the whole level is drawn leaning by the world\'s tilt', () => {
  const world = makeWorld(LEVEL_1);
  const view = viewOf();
  play(world, view, 'right', 1);
  const ctx = fakeContext();
  drawView(ctx, view, world);
  const leans = ctx.calls.filter((call) => call.name === 'rotate').map((call) => call.args[0]);
  const worldLeans = leans.filter((angle) => angle === world.tilt);
  assert.ok(Math.abs(world.tilt - Math.PI / 6) < 1e-9);
  assert.equal(worldLeans.length, 6, 'clouds, three hill layers, the ground and the effects');
});

test('drawing never changes the world', () => {
  const world = makeWorld(LEVEL_1);
  const view = viewOf();
  play(world, view, 'right', 0.4);
  const before = JSON.stringify([Array.from(world.blobs[0].x), Array.from(world.blobs[0].vx), world.tilt, world.steps]);
  for (let i = 0; i < 5; i++) {
    updateView(view, world, 1 / 60);
    drawView(fakeContext(), view, world);
  }
  assert.equal(JSON.stringify([Array.from(world.blobs[0].x), Array.from(world.blobs[0].vx), world.tilt, world.steps]), before);
});

test('a bump is answered: the world hops, ticks fly, dust rises where the blob left the ground', () => {
  const world = makeWorld(LEVEL_1);
  const view = viewOf();
  play(world, view, 'both', 0.5);
  assert.equal(view.effects.particles.length, 0);
  assert.ok(view.camera.lift < -0.1, 'the world sinks while the bump is charged');
  play(world, view, 'none', 2 / 60);
  const kinds = new Set(view.effects.particles.map((p) => p.kind));
  assert.deepEqual([...kinds].sort(), ['dust', 'tick']);
  assert.ok(view.camera.liftSpeed > 0 || view.camera.lift > 0);
});

test('a bump in the air jolts the world but raises no dust', () => {
  const world = makeWorld(LEVEL_1);
  const view = viewOf();
  play(world, view, 'both', 0.5);
  play(world, view, 'none', 0.15);
  view.effects.particles.length = 0;
  play(world, view, 'both', 0.2);
  play(world, view, 'none', 2 / 60);
  assert.deepEqual([...new Set(view.effects.particles.map((p) => p.kind))], ['tick']);
});

test('a landing is answered with dust and a wince; rolling over a crease is not', () => {
  const world = makeWorld(LEVEL_1);
  const view = viewOf();
  play(world, view, 'both', 0.5);
  play(world, view, 'none', 1);
  view.effects.particles.length = 0;
  play(world, view, 'none', 0.5);
  assert.ok(view.effects.particles.some((p) => p.kind === 'dust'), 'dust on landing');
  const quiet = viewOf();
  const { id } = world.blobs[0];
  answerEvents(quiet, world, [{ type: 'land', blob: id, speed: 0.5 }]);
  assert.equal(quiet.effects.particles.length, 0);
  assert.equal(quiet.actors.get(id).wince, 0);
  answerEvents(quiet, world, [{ type: 'land', blob: id, speed: 6 }, { type: 'land', blob: 999, speed: 6 }]);
  assert.ok(quiet.actors.get(id).wince > 0, 'a hard landing makes that blob wince');
});

test('the flag is answered with a burst of paper and a cheer', () => {
  const world = worldWithBlobAt(45.8, 2.3);
  const view = viewOf();
  play(world, view, 'right', 1.5);
  assert.ok(world.finished);
  assert.ok(view.effects.particles.filter((p) => p.kind === 'bit').length > 10);
  assert.ok(view.cheer > 0.5);
  assert.ok(view.effects.particles.some((p) => p.kind === 'number' && p.text === '+1') || view.effects.particles.length > 20);
  assert.equal(view.actors.size, 0, 'the blob has left the level, and its face with it');
});

test('starting over clears what the last run left behind and puts the camera on the blob', () => {
  const world = worldWithBlobAt(45.8, 2.3);
  const view = viewOf();
  play(world, view, 'right', 1.5);
  resetView(view);
  const fresh = makeWorld(LEVEL_1);
  updateView(view, fresh, 1 / 60);
  assert.equal(view.effects.particles.length, 0);
  assert.ok(view.cheer < 0.1);
  assert.ok(Math.abs(view.camera.x - centreOf(fresh.blobs[0]).x) < 0.5);
});

test('it draws on a narrow screen and on a low one', () => {
  for (const [width, height] of [[375, 667], [667, 375]]) {
    const world = makeWorld(LEVEL_1);
    const view = viewOf(width, height);
    play(world, view, 'left', 0.3);
    const ctx = fakeContext();
    drawView(ctx, view, world);
    assert.deepEqual(ctx.calls.find((call) => call.name === 'fillRect').args, [0, 0, width, height]);
  }
});

/* ---------- more than one blob, and the things of a level ---------- */

const kindsOf = (view) => view.effects.particles.map((p) => p.kind);
const numbersOf = (view) => view.effects.particles.filter((p) => p.kind === 'number').map((p) => p.text);

/** A view on a level of the game, with a world of it played hands off for a while. */
function watched(level, seconds, stopAt = () => false) {
  const world = makeWorld(level);
  const view = makeView(level);
  resizeView(view, 1280, 720);
  const seen = [];
  for (let frame = 0; frame < seconds * 60 && !stopAt(world, seen); frame++) {
    for (let i = 0; i < STEP_HZ / 60; i++) {
      stepWorld(world, inputAt(level.walkthrough, world.steps));
      answerEvents(view, world, world.events);
      seen.push(...world.events.map((event) => event.type));
    }
    updateView(view, world, 1 / 60);
  }
  return { world, view, seen };
}

test('a berry eaten is answered with jam, a +1 and a happy face', () => {
  const { world, view } = watched(LEVEL_1, 6, (w) => w.eaten === 1);
  assert.deepEqual(numbersOf(view), ['+1']);
  assert.ok(kindsOf(view).filter((kind) => kind === 'bit').length >= 10);
  assert.ok(view.actors.get(world.blobs[0].id).yum > 0);
});

test('a split gives every single a face of its own; a gather takes them back', () => {
  const split = watched(LEVEL_2, 10, (w) => w.blobs.length === 3);
  updateView(split.view, split.world, 1 / 60);
  assert.equal(split.view.actors.size, 3);
  assert.ok(kindsOf(split.view).includes('bit'));
  const joined = watched(LEVEL_2, 20, (w, seen) => seen.filter((type) => type === 'join').length === 2);
  updateView(joined.view, joined.world, 1 / 60);
  assert.equal(joined.view.actors.size, 1);
  assert.equal(joined.view.shapes.size, 1, 'the shapes of the singles are forgotten too');
});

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

test('a level that starts over is answered by a clean view', () => {
  const view = makeView(LEVEL_2);
  const world = makeWorld(LEVEL_2);
  view.effects.particles.push({ kind: 'bit', x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, size: 0.1, turn: 0, colour: '#fff' });
  view.cheer = 1;
  answerEvents(view, world, [{ type: 'lost', x: 45, size: 1 }, { type: 'startover' }, { type: 'finish', time: 1 }]);
  assert.equal(view.effects.particles.length, 0);
  assert.equal(view.cheer, 0);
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

test('the things of a level are drawn with it, and each of their events is answered', () => {
  const level = LEVELS[2];
  const { world, view, seen } = watched(level, 4, (w, types) => types.includes('bounce'));
  assert.ok(seen.includes('bounce'));
  assert.ok(view.effects.particles.filter((p) => p.kind === 'bit').length >= 4, 'spores fly off the puffball');
  assert.equal(view.props.length, level.things.length);
  const ctx = fakeContext();
  drawView(ctx, view, world);
  assert.ok(ctx.colours.includes(PALETTE.puff));
});

test('a sting is answered with a jolt, jam, a wince and a −1; an opening gate with a jolt and dust', () => {
  const world = makeWorld(LEVELS[4]);
  const view = makeView(LEVELS[4]);
  resizeView(view, 1280, 720);
  const { id } = world.blobs[0];
  updateView(view, world, 1 / 60);
  answerEvents(view, world, [{ type: 'sting', blob: id, x: 11, y: 2.5, size: 1 }, { type: 'sting', blob: 999, x: 11, y: 2.5, size: 0 }]);
  assert.deepEqual(numbersOf(view), ['\u22121', '\u22121']);
  assert.ok(view.actors.get(id).wince > 0);
  assert.ok(view.camera.liftSpeed !== 0);
  const quiet = makeView(LEVELS[5]);
  answerEvents(quiet, makeWorld(LEVELS[5]), [{ type: 'open', x: 11, y: 2 }]);
  assert.ok(kindsOf(quiet).every((kind) => kind === 'dust') && quiet.effects.particles.length >= 8);
  assert.ok(quiet.camera.liftSpeed !== 0);
});
