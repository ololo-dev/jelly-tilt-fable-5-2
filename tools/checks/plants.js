// The plants on the real page: they hang with gravity, bend under the blob and
// shake at a bump.

import assert from 'node:assert/strict';
import { hold, openGame, snapshot, until } from '../browser.js';

const mean = (numbers) => numbers.reduce((sum, n) => sum + n, 0) / (numbers.length || 1);

/** The plants in view that no blob is near enough to push. */
function farPlants(state) {
  return state.living.plants.filter((plant) => state.blobs.every((blob) => Math.abs(blob.x - plant.x) > 2));
}

export async function checkPlants() {
  const game = await openGame({ query: '?level=1' });
  const { page } = game;
  await page.waitForTimeout(1200);
  const rest = await snapshot(page);
  const under = rest.living.plants.filter((plant) => Math.abs(plant.x - rest.x) < 0.45 && Math.abs(plant.x - rest.x) > 0.02);
  assert.ok(under.length > 0 && under.every((plant) => Math.sign(plant.bend) === Math.sign(plant.x - rest.x) && Math.abs(plant.bend) > 0.2), 'plants bend away under the blob');
  assert.ok(Math.abs(mean(farPlants(rest).map((plant) => plant.bend))) < 0.05, 'and stand straight where nothing touches them');
  await hold(game, 'both');
  await until(page, 's.charge === 1');
  await hold(game, 'none');
  await until(page, 's.bumps === 1');
  const shaken = await snapshot(page);
  assert.ok(Math.max(...shaken.living.plants.map((plant) => Math.abs(plant.speed))) > 2, 'a bump shakes the plants');
  await page.waitForTimeout(2500);
  for (const [side, sign] of [['left', -1], ['right', 1]]) {
    await hold(game, side);
    await until(page, `Math.abs(s.tilt) > 0.52 && Math.sign(s.tilt) === ${sign}`);
    await page.waitForTimeout(500);
    const leaning = await snapshot(page);
    const far = farPlants(leaning);
    assert.ok(far.length > 5 && far.every((plant) => Math.sign(plant.bend) === sign), `plants hang to the ${side} when that side is down`);
  }
  await hold(game, 'none');
  assert.deepEqual(game.errors, []);
  await game.close();
  console.log('ok  plants: bent away under the blob, shaken by a bump, hanging to the low side of a tilted world');
}
