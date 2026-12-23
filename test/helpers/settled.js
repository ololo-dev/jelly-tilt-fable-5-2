// The creatures of a level for tests: settled, put beside a blob, left to live for a while.

import { heightAt } from '../../src/rules/terrain.js';
import { makeWorld } from '../../src/rules/world.js';
import { settleCreatures } from '../../src/view/creatureHomes.js';
import { updateCreatures } from '../../src/view/creatures.js';
import { buildScenery } from '../../src/view/scenery.js';
import { BARE_1, LEVEL_1, moveTo } from './drive.js';

export function settle(level) {
  const scenery = buildScenery(level);
  return settleCreatures(level, scenery.groundRuns, scenery.region);
}

/** A world whose blob has been put at x, a little over the ground; hands off unless told. */
export function worldAt(x, { level = BARE_1, tilt = 0 } = {}) {
  const world = makeWorld(level);
  moveTo(world.blobs[0], x, heightAt(level.terrain, x) + 0.5);
  world.tilt = tilt;
  return world;
}

/** One creature of a kind, at home at x on the flat start of level 1, free to go 3 m each way. */
export function one(kind, x = 20) {
  const [creature] = settle(LEVEL_1);
  return { ...creature, kind, home: x, x, range: [x - 3, x + 3], look: { x: 0, y: 0 }, air: { x: 0, y: 0 }, facing: 1, headroom: 5, airRoom: [-2.6, 2.6] };
}

export function live(creatures, world, seconds, still = false) {
  for (let i = 0; i < seconds * 60; i++) updateCreatures(creatures, world, 1 / 60, still);
}
