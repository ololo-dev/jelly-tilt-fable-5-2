import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { drawPlants } from '../src/view/plantArt.js';
import { updatePlants } from '../src/view/plants.js';
import { REGIONS, regionOf } from '../src/view/regions.js';
import { LEVEL_1 } from './helpers/drive.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';
import { ALL, QUIET, plantsOf } from './helpers/grown.js';

test('only plants in view are moved and drawn; the dark grass goes behind the ground, the rest in front', () => {
  const plants = plantsOf(LEVEL_1);
  updatePlants(plants, { min: 5, max: 9 }, { ...QUIET, tilt: 0.5 }, 0.5, false);
  assert.ok(plants.filter((plant) => plant.x < 5 || plant.x > 9).every((plant) => plant.bend === 0));
  assert.ok(plants.filter((plant) => plant.x > 5 && plant.x < 9).every((plant) => plant.bend !== 0));
  const region = regionOf(1);
  const back = fakeContext();
  drawPlants(back, plants, { min: 5, max: 9 }, region, false);
  assert.deepEqual(back.colours, [region.tones.grass]);
  assert.equal(countCalls(back, 'fill'), 0);
  const front = fakeContext();
  drawPlants(front, plants, { min: 5, max: 9 }, region, true);
  assert.deepEqual(front.colours, [region.tones.grassRim, region.tones.petal, region.tones.heart, region.tones.seed]);
  const far = fakeContext();
  drawPlants(far, plants, { min: 500, max: 600 }, region, true);
  assert.equal(countCalls(far, 'quadraticCurveTo') + countCalls(far, 'arc'), 0);
});

test('every region draws its own flower and its own tall plant', () => {
  const shapes = REGIONS.map((region) => {
    const plants = plantsOf(LEVELS[region.levels[0] - 1]).filter((plant) => plant.kind !== 'grass');
    const ctx = fakeContext();
    drawPlants(ctx, plants, ALL, region, true);
    return ['arc', 'lineTo', 'ellipse', 'quadraticCurveTo'].map((name) => Math.round((10 * countCalls(ctx, name)) / plants.length)).join();
  });
  assert.equal(new Set(shapes).size, 3, shapes.join(' | '));
});
