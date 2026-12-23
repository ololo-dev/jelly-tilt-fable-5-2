import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { makeWorld } from '../src/rules/world.js';
import { answerEvents } from '../src/view/answers.js';
import { updateView } from '../src/view/renderer.js';
import { makeView, resizeView } from '../src/view/view.js';
import { LEVEL_1, LEVEL_2, worldWithBlobAt } from './helpers/drive.js';
import { numbersOf, play, viewOf, watched } from './helpers/watch.js';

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

const kindsOf = (view) => view.effects.particles.map((p) => p.kind);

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

test('a level that starts over is answered by a clean view', () => {
  const view = makeView(LEVEL_2);
  const world = makeWorld(LEVEL_2);
  view.effects.particles.push({ kind: 'bit', x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1, size: 0.1, turn: 0, colour: '#fff' });
  view.cheer = 1;
  answerEvents(view, world, [{ type: 'lost', x: 45, size: 1 }, { type: 'startover' }, { type: 'finish', time: 1 }]);
  assert.equal(view.effects.particles.length, 0);
  assert.equal(view.cheer, 0);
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

/* ---------- the living world, and less motion ---------- */
