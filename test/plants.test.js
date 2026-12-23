import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heightAt } from '../src/rules/terrain.js';
import { shakePlants, stemOf, updatePlants } from '../src/view/plants.js';
import { LEVEL_1 } from './helpers/drive.js';
import { ALL, QUIET, plantsOf } from './helpers/grown.js';

const mean = (numbers) => numbers.reduce((sum, n) => sum + n, 0) / numbers.length;

/** Let the plants move for a while. */
function sway(plants, around, seconds, still = false) {
  for (let i = 0; i < seconds * 60; i++) updatePlants(plants, ALL, around, 1 / 60, still);
}

test('a plant left alone stands as it grew; less motion keeps it there', () => {
  const plants = plantsOf(LEVEL_1).slice(0, 40);
  sway(plants, QUIET, 3);
  for (const plant of plants) assert.ok(Math.abs(plant.bend) < 0.06, 'only the breeze');
  sway(plants, { tilt: 0.5, time: 0, feet: [{ x: plants[3].x, y: plants[3].y, reach: 1 }] }, 2, true);
  for (const plant of plants) assert.deepEqual([plant.bend, plant.speed], [0, 0]);
});

test('plants hang the way gravity pulls: downhill when the world tilts, more so the taller they are', () => {
  for (const tilt of [0.5, -0.5]) {
    const plants = plantsOf(LEVEL_1);
    sway(plants, { ...QUIET, tilt }, 3);
    for (const plant of plants) assert.equal(Math.sign(plant.bend), Math.sign(tilt), `a ${plant.kind} at tilt ${tilt}`);
    const bendOf = (kind) => mean(plants.filter((plant) => plant.kind === kind).map((plant) => Math.abs(plant.bend)));
    assert.ok(bendOf('tall') > bendOf('flower') && bendOf('flower') > bendOf('grass'));
    const tip = stemOf(plants[10], plants[10].height).tip[0] - plants[10].x;
    assert.equal(Math.sign(tip), Math.sign(tilt), 'the tip is on the downhill side');
  }
});

test('a plant bends away from a blob that rolls onto it, and stands up again when it has gone', () => {
  const plants = plantsOf(LEVEL_1).filter((plant) => plant.x > 8 && plant.x < 12);
  const blob = { x: 10, y: heightAt(LEVEL_1.terrain, 10) + 0.05, reach: 0.5 };
  sway(plants, { ...QUIET, feet: [blob] }, 2);
  for (const plant of plants.filter((p) => Math.abs(p.x - blob.x) < 0.6)) {
    assert.equal(Math.sign(plant.bend), Math.sign(plant.x - blob.x), `the plant at ${plant.x}`);
    assert.ok(Math.abs(plant.bend) > 0.25);
  }
  for (const plant of plants.filter((p) => Math.abs(p.x - blob.x) > 1.2)) assert.ok(Math.abs(plant.bend) < 0.06, 'out of reach');
  sway(plants, QUIET, 3);
  for (const plant of plants) assert.ok(Math.abs(plant.bend) < 0.06);
});

test('a blob in the air over a plant does not bend it', () => {
  const plants = plantsOf(LEVEL_1).filter((plant) => plant.x > 9 && plant.x < 11);
  sway(plants, { ...QUIET, feet: [{ x: 10, y: heightAt(LEVEL_1.terrain, 10) + 2.5, reach: 0.5 }] }, 2);
  for (const plant of plants) assert.ok(Math.abs(plant.bend) < 0.06);
});

test('a bump shakes every plant its own way; a landing shakes those nearby, away from it; all settle', () => {
  const plants = plantsOf(LEVEL_1);
  shakePlants(plants, 1);
  assert.ok(plants.every((plant) => plant.speed !== 0));
  assert.ok(plants.some((plant) => plant.speed > 0) && plants.some((plant) => plant.speed < 0));
  sway(plants, QUIET, 0.1);
  assert.ok(Math.max(...plants.map((plant) => Math.abs(plant.bend))) > 0.3);
  sway(plants, QUIET, 4);
  assert.ok(plants.every((plant) => Math.abs(plant.bend) < 0.06 && Math.abs(plant.speed) < 0.5), 'the shaking dies away');
  const fresh = plantsOf(LEVEL_1);
  shakePlants(fresh, 1, { x: 20, reach: 2 });
  for (const plant of fresh) {
    if (Math.abs(plant.x - 20) >= 2) assert.equal(plant.speed, 0);
    else if (plant.x !== 20) assert.equal(Math.sign(plant.speed), Math.sign(plant.x - 20));
  }
});

test('a slow page moves the plants as far as a fast one, and never throws them', () => {
  const fast = plantsOf(LEVEL_1).slice(0, 20);
  const slow = plantsOf(LEVEL_1).slice(0, 20);
  const around = { ...QUIET, tilt: 0.5 };
  for (let i = 0; i < 120; i++) updatePlants(fast, ALL, around, 1 / 60, false);
  for (let i = 0; i < 8; i++) updatePlants(slow, ALL, around, 0.25, false);
  fast.forEach((plant, i) => assert.ok(Math.abs(plant.bend - slow[i].bend) < 0.05 && Number.isFinite(slow[i].bend)));
});

test('a stem never folds flat onto the ground, however hard it is pushed', () => {
  const [plant] = plantsOf(LEVEL_1);
  plant.bend = 9;
  const stem = stemOf(plant, 1);
  assert.ok(stem.angle <= 1.5 && stem.tip[1] > plant.y);
});
