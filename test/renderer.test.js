import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { makeWorld } from '../src/rules/world.js';
import { PALETTE } from '../src/view/palette.js';
import { drawView, livingOf, updateView } from '../src/view/renderer.js';
import { makeView, resizeView } from '../src/view/view.js';
import { centreOf, LEVEL_1 } from './helpers/drive.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';
import { play, viewOf, watched } from './helpers/watch.js';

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

const bendOf = (view) => Math.max(...view.plants.map((plant) => Math.abs(plant.bend)));

test('a level is drawn in the colours of its region, with its plants and its creatures', () => {
  for (const level of [LEVELS[0], LEVELS[4], LEVELS[8]]) {
    const { world, view } = watched(level, 0.5);
    const { tones } = view.scenery.region;
    const ctx = fakeContext();
    drawView(ctx, view, world);
    for (const tone of ['skyTop', 'soil', 'grass', 'grassRim', 'petal']) assert.ok(ctx.colours.includes(tones[tone]) || tone === 'skyTop', `level ${level.id}: ${tone}`);
    assert.ok(view.plants.length > 200 && view.creatures.length >= 2);
    assert.equal(livingOf(view).region, view.scenery.region.key);
  }
});

test('scenery is drawn before everything that matters to a blob: the flag, the things, the berries, the blob', () => {
  const level = LEVELS[2];
  const { world, view } = watched(level, 2);
  const ctx = fakeContext();
  drawView(ctx, view, world);
  const { tones } = view.scenery.region;
  const last = (colour) => ctx.colours.lastIndexOf(colour);
  const first = (colour) => ctx.colours.indexOf(colour);
  // (The petals of the meadow are the paper of the flag's pole, so they are left out of the count.)
  const scenery = Math.max(last(tones.heart), last(tones.seed), last(tones.fur), last(tones.furLight));
  assert.ok(scenery > 0);
  for (const colour of [PALETTE.flag, PALETTE.puff, PALETTE.berry, PALETTE.blob]) {
    assert.ok(first(colour) > scenery, `${colour} is drawn after the last plant and creature`);
  }
});

test('the plants lean with the tilt, bend under the blob and shake at a bump; the creatures feel all of it', () => {
  const world = makeWorld(LEVEL_1);
  const view = viewOf();
  play(world, view, 'none', 1);
  const under = view.plants.filter((plant) => Math.abs(plant.x - 3) < 0.4 && plant.x !== 3);
  assert.ok(under.length >= 1 && under.every((plant) => Math.sign(plant.bend) === Math.sign(plant.x - 3) && Math.abs(plant.bend) > 0.2), 'pressed away from the blob that rests on them');
  play(world, view, 'both', 0.5);
  play(world, view, 'none', 2 / 60);
  assert.ok(view.creatures.every((creature) => creature.startle > 0.5), 'the bump startles everyone');
  const seen = livingOf(view).plants;
  assert.ok(seen.length > 10 && seen.every((plant) => plant.speed !== 0), 'and shakes every plant in view');
  play(world, view, 'left', 1.5);
  const far = livingOf(view).plants.filter((plant) => Math.abs(plant.x - centreOf(world.blobs[0]).x) > 2);
  assert.ok(far.length > 5 && far.every((plant) => plant.bend < 0), 'everything hangs to the low side');
  assert.ok(view.creatures.every((creature) => creature.slide < 0 && creature.cling > 0.9));
});

test('with less motion plants and creatures keep still, nothing shakes and the level is drawn upright', () => {
  const world = makeWorld(LEVEL_1);
  const view = makeView(LEVEL_1, true);
  resizeView(view, 1280, 720);
  const creaturesBefore = JSON.stringify(view.creatures);
  play(world, view, 'right', 1);
  play(world, view, 'both', 0.5);
  play(world, view, 'none', 0.1);
  play(world, view, 'right', 1);
  assert.equal(world.bumps, 1);
  assert.ok(Math.abs(world.tilt - Math.PI / 6) < 1e-9, 'the world itself tilts as ever');
  assert.equal(bendOf(view), 0, 'no plant has moved');
  assert.ok(view.plants.every((plant) => plant.speed === 0), 'and none is waiting to');
  assert.equal(JSON.stringify(view.creatures), creaturesBefore, 'no creature has moved or been startled');
  assert.deepEqual([view.camera.tilt, view.camera.lift, view.time], [0, 0, 0], 'no lean, no hop, no sway');
  const ctx = fakeContext();
  drawView(ctx, view, world);
  assert.ok(ctx.calls.filter((call) => call.name === 'rotate').every((call) => call.args[0] === 0 || Math.abs(call.args[0]) < 0.4), 'the level is not rotated by the tilt');
  assert.equal(ctx.calls.filter((call) => call.name === 'rotate' && call.args[0] === world.tilt).length, 0);
  assert.deepEqual(livingOf(view).calm, true);
});

test('the choice can change in the middle of a level: the view calms down at once', () => {
  const world = makeWorld(LEVEL_1);
  const view = viewOf();
  play(world, view, 'right', 1);
  assert.ok(bendOf(view) > 0.2 && view.camera.tilt > 0.5);
  view.calm = true;
  play(world, view, 'right', 2 / 60);
  assert.equal(view.camera.tilt, 0);
  assert.ok(livingOf(view).plants.every((plant) => plant.bend === 0 && plant.speed === 0), 'every plant in view stands still');
});
