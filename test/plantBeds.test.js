import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { heightAt } from '../src/rules/terrain.js';
import { berryGround, takenBy } from '../src/view/plantBeds.js';
import { LEVEL_1 } from './helpers/drive.js';
import { plantsOf } from './helpers/grown.js';

test('the plants of a level are grown the same on every visit: grass, flowers and tall plants', () => {
  for (const level of [LEVELS[0], LEVELS[4], LEVELS[8]]) {
    const plants = plantsOf(level);
    assert.deepEqual(plantsOf(level), plants);
    assert.ok(plants.length > 200);
    const share = (kind) => plants.filter((plant) => plant.kind === kind).length / plants.length;
    assert.ok(share('grass') > 0.5 && share('flower') > 0.1 && share('tall') > 0.06, `level ${level.id}`);
    assert.deepEqual(plants.map((plant) => plant.x), plants.map((plant) => plant.x).sort((a, b) => a - b));
  }
});

test('every plant stands on the ground it grew from', () => {
  for (const plant of plantsOf(LEVEL_1).filter((p) => p.x > 0.5 && p.x < 49.5 && Math.abs(p.x - 30) > 0.5)) {
    assert.ok(Math.abs(plant.y - heightAt(LEVEL_1.terrain, plant.x)) < 0.1, `plant at ${plant.x}`);
  }
});

test('nothing grows under a thing, on a plate or at the flag; only grass grows under a low berry', () => {
  for (const level of LEVELS) {
    const plants = plantsOf(level);
    for (const [from, to] of takenBy(level)) {
      assert.equal(plants.filter((plant) => plant.x > from && plant.x < to).length, 0, `level ${level.id}: ${from} to ${to}`);
    }
    for (const [from, to] of berryGround(level, 0.55)) {
      assert.ok(plants.filter((plant) => plant.x > from && plant.x < to).every((plant) => plant.kind === 'grass'), `level ${level.id}: a berry at ${(from + to) / 2}`);
    }
  }
  const taken = takenBy(LEVELS[5]);
  assert.ok(taken.some(([from, to]) => from < 7 && to > 7), 'the plate of a gate');
  assert.ok(taken.some(([from, to]) => from < 11 && to > 11), 'the gate itself');
  assert.equal(takenBy(LEVELS[3]).length, 1, 'wind takes no ground: only the flag does');
  assert.deepEqual(berryGround(LEVELS[2], 1).map(([from]) => from + 1), [16, 30, 37], 'the berries hung high over the puffballs take none');
});
