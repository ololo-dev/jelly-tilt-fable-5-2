import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { makeWorld } from '../src/rules/world.js';
import { REGIONS } from '../src/view/regions.js';
import { updateView } from '../src/view/renderer.js';
import { actorOf, findBlob, makeView, resetView, resizeView } from '../src/view/view.js';
import { centreOf, LEVEL_1, LEVEL_2, worldWithBlobAt } from './helpers/drive.js';
import { play, viewOf } from './helpers/watch.js';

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

test('a view is made once for a level: its scenery, its plants and creatures, its things, and nothing left over', () => {
  for (const index of [0, 5, 11]) {
    const level = LEVELS[index];
    const view = makeView(level);
    assert.equal(view.scenery.region, REGIONS[Math.floor(index / 4)]);
    assert.ok(view.plants.length > 0, 'plants');
    assert.ok(view.creatures.length > 0, 'creatures');
    assert.equal(view.props.length, level.things.length);
    assert.equal(view.calm, false);
    assert.deepEqual([view.actors.size, view.shapes.size, view.leaving.length, view.effects.particles.length, view.time, view.cheer], [0, 0, 0, 0, 0, 0]);
  }
  assert.equal(makeView(LEVEL_1, true).calm, true, 'less motion is asked for when the view is made');
});

test('the same level gives the same view on every visit', () => {
  const places = (view) => [view.plants.map((plant) => [plant.kind, plant.x]), view.creatures.map((creature) => [creature.kind, creature.home])];
  assert.deepEqual(places(makeView(LEVEL_2)), places(makeView(LEVEL_2)));
});

test('the view is fitted to its canvas: the camera sees more of the level on a wide screen than on a narrow one', () => {
  const wide = makeView(LEVEL_1);
  const narrow = makeView(LEVEL_1);
  resizeView(wide, 1280, 720);
  resizeView(narrow, 375, 667);
  assert.deepEqual([wide.camera.width, wide.camera.height], [1280, 720]);
  assert.deepEqual([narrow.camera.width, narrow.camera.height], [375, 667]);
});

test('every blob has one face, kept from picture to picture; a blob is found by its number', () => {
  const world = makeWorld(LEVEL_1);
  const view = makeView(LEVEL_1);
  const [blob] = world.blobs;
  const face = actorOf(view, blob);
  assert.equal(actorOf(view, blob), face);
  assert.equal(view.actors.size, 1);
  assert.equal(findBlob(world, blob.id), blob);
  assert.equal(findBlob(world, blob.id + 100), undefined);
  resetView(view);
  assert.equal(view.actors.size, 0, 'starting over forgets the faces');
});
