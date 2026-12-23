// Where the plants grow: sown along the ground of a level by a seeded rule, the
// same on every visit. Nothing grows under a thing, on a plate or at the flag,
// and near a low berry only grass, so that nothing is taken for a berry.

import { heightAt } from '../rules/terrain.js';
import { makeRandom } from './ink.js';
import { resample } from './scenery.js';

/** One plant about every this many metres of ground. */
const SPACING = 0.42;

/** What each kind is like: how tall, how easily it hangs with gravity, how many in a hundred. */
const KINDS = {
  grass: { height: [0.16, 0.36], flex: 0.55, share: 62 },
  flower: { height: [0.3, 0.5], flex: 0.8, share: 23 },
  tall: { height: [0.55, 0.95], flex: 1.05, share: 15 },
};

function kindFor(roll) {
  let upTo = 0;
  for (const [kind, { share }] of Object.entries(KINDS)) {
    upTo += share;
    if (roll * 100 < upTo) return kind;
  }
  return 'grass';
}

/**
 * The stretches of ground where nothing grows and nobody lives: under the things of the
 * level and at the flag, so that scenery never stands in front of what acts on a blob.
 * @returns {number[][]} [from, to] in metres
 */
export function takenBy(level) {
  const taken = [[level.flag.x - 0.6, level.flag.x + 0.6]];
  for (const spec of level.things) {
    if (spec.kind === 'wind') continue;
    const half = (spec.width ?? 1) / 2 + 0.25;
    taken.push([spec.x - half, spec.x + half]);
    if (spec.plate !== undefined) taken.push([spec.plate - 0.85, spec.plate + 0.85]);
  }
  return taken;
}

/** A berry no higher than this over the ground is in reach of what stands there, metres. */
const LOW_BERRY = 1.6;

/**
 * The stretches of ground under the berries that hang low: only grass grows there and nobody
 * lives there, so a berry is never read as part of a flower or an animal.
 * @param {number} room  how far to each side of a berry, metres
 * @returns {number[][]} [from, to] in metres
 */
export function berryGround(level, room) {
  return level.berries
    .filter((berry) => berry.y - heightAt(level.terrain, berry.x) < LOW_BERRY)
    .map((berry) => [berry.x - room, berry.x + room]);
}

const within = (stretches, x) => stretches.some(([from, to]) => x > from && x < to);

function makePlant(random, x, y, onlyGrass) {
  const kind = onlyGrass ? 'grass' : kindFor(random());
  const { height, flex } = KINDS[kind];
  const blades = kind === 'grass' ? 2 + Math.floor(random() * 3) : 1;
  return {
    kind,
    x,
    y,
    height: height[0] + random() * (height[1] - height[0]),
    /** How it stands when nothing touches it, radians from straight up. */
    lean: (random() - 0.5) * 0.24,
    flex: flex * (0.8 + random() * 0.4),
    blades: Array.from({ length: blades }, (_, b) => ({ lean: (b - (blades - 1) / 2) * 0.34 + (random() - 0.5) * 0.2, length: 0.6 + random() * 0.4 })),
    /** Grass in front of the ground's edge is pale, grass behind it dark. */
    front: kind !== 'grass' || random() < 0.45,
    phase: random() * 6.28,
    /** Which way a bump throws it, -1 to 1. */
    twitch: random() * 2 - 1,
    /** How far it is bent from its rest now, radians, and how fast that changes. */
    bend: 0,
    speed: 0,
  };
}

/**
 * Grow the plants of a level along its ground.
 * @param {import('../rules/levels.js').Level} level
 * @param {number[][][]} groundRuns  the stretches of ground one can stand on
 * @returns {ReturnType<typeof makePlant>[]} sorted by x
 */
export function growPlants(level, groundRuns) {
  const random = makeRandom(level.id * 131 + 7);
  const taken = takenBy(level);
  const berries = berryGround(level, 0.55);
  const plants = [];
  for (const run of groundRuns) {
    for (const [x, y] of resample(run, SPACING)) {
      const at = x + (random() - 0.5) * 0.3;
      const plant = makePlant(random, at, y, within(berries, at));
      if (!within(taken, at) && random() > 0.22) plants.push(plant);
    }
  }
  return plants.sort((a, b) => a.x - b.x);
}
