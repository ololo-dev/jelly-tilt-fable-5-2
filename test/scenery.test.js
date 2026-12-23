import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heightAt } from '../src/rules/terrain.js';
import { growPlants } from '../src/view/plantBeds.js';
import { stemOf, updatePlants } from '../src/view/plants.js';
import { buildScenery } from '../src/view/scenery.js';
import { grassOf } from './helpers/drawn.js';
import { LEVEL_1 } from './helpers/drive.js';

test('the scenery of a level is laid out the same every time', () => {
  const a = buildScenery(LEVEL_1);
  const b = buildScenery(LEVEL_1);
  assert.deepEqual(a.groundRuns, b.groundRuns);
  assert.deepEqual(growPlants(LEVEL_1, a.groundRuns), growPlants(LEVEL_1, b.groundRuns));
  assert.deepEqual(a.hills.map((hill) => hill.trees), b.hills.map((hill) => hill.trees));
  assert.deepEqual(a.clouds, b.clouds);
});

test('the drawn ground is the level\'s ground, running on flat beyond the end walls', () => {
  const [outline] = buildScenery(LEVEL_1).outlines;
  assert.deepEqual(outline.slice(1, -1), LEVEL_1.terrain.strips[0].map((p) => [p.x, p.y]));
  assert.deepEqual(outline[0], [-60, 8]);
  assert.deepEqual(outline.at(-1), [110, 8]);
});

test('grass grows on what can be stood on, and the three walls are faces of earth', () => {
  const scenery = buildScenery(LEVEL_1);
  assert.equal(scenery.tops.length, 4, 'left top, B to G, H to K, right top');
  assert.deepEqual(scenery.tops[1].map(([x]) => x), [0, 8, 14, 20, 26, 30]);
  assert.deepEqual(scenery.walls.map((wall) => [wall.x, wall.bottom, wall.top, wall.lit]), [
    [0, 2, 8, false],
    [30, 2, 3.2, true],
    [50, 1.7, 8, true],
  ]);
  assert.deepEqual([scenery.pits, scenery.caves, scenery.undersides, scenery.roots], [[], [], [], []]);
});

test('every tuft of grass stands on the ground', () => {
  const scenery = buildScenery(LEVEL_1);
  const tufts = grassOf(scenery);
  assert.ok(tufts.length > 100);
  for (const tuft of tufts.filter((t) => t.x > 0.5 && t.x < 49.5 && Math.abs(t.x - 30) > 0.5)) {
    assert.ok(Math.abs(tuft.y - heightAt(LEVEL_1.terrain, tuft.x)) < 0.1, `tuft at ${tuft.x}`);
  }
  assert.ok(growPlants(LEVEL_1, scenery.groundRuns).some((plant) => plant.kind === 'flower'), 'and among them stand flowers');
});

test('grass bends away under the blob', () => {
  const scenery = buildScenery(LEVEL_1);
  const tuft = grassOf(scenery).find((t) => t.x > 4 && t.x < 6);
  const tipOf = (blobX) => {
    const one = { ...tuft, bend: 0, speed: 0 };
    const around = { tilt: 0, time: 0, feet: [{ x: blobX, y: tuft.y, reach: 0.5 }] };
    for (let i = 0; i < 120; i++) updatePlants([one], { min: 0, max: 50 }, around, 1 / 60, false);
    return stemOf(one, one.height).tip[0];
  };
  const free = tipOf(20);
  assert.ok(tipOf(tuft.x - 0.3) > free + 0.05, 'a blob on its left pushes it right');
  assert.ok(tipOf(tuft.x + 0.3) < free - 0.05, 'a blob on its right pushes it left');
});
