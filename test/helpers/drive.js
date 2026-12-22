// Helpers for driving a world in tests: hold something for a while, measure the blob.

import level1 from '../../src/levels/level1.js';
import { STEP_HZ } from '../../src/rules/constants.js';
import { LEVELS, makeLevel } from '../../src/rules/levels.js';
import { centreOf, kick, makeBlob, radiusOf, velocityOf } from '../../src/rules/softbody.js';
import { inputOf } from '../../src/rules/walkthrough.js';
import { adopt, makeWorld, stepWorld } from '../../src/rules/world.js';

/** Level 1 as the game plays it, berries and all. */
export const LEVEL_1 = LEVELS[0];
/** Level 2: the tunnel, the squeeze, the wall and the pit. */
export const LEVEL_2 = LEVELS[1];
/** The ground of level 1 with nothing to eat on it: one blob stays one blob. */
export const BARE_1 = makeLevel({ ...level1, berries: [] }, 1);

/** A level of one's own for a test, from the same kind of description the level files give. */
export function levelOf(data) {
  return makeLevel({ name: 'Test', start: 2, flag: 1e6, berries: [], walkthrough: [], ...data }, 99);
}

/**
 * Step the world for `seconds` while holding 'none' | 'left' | 'right' | 'both',
 * with split or gather too when `also` says so. Returns all events.
 * @param {{split?: boolean, gather?: boolean}} [also]
 */
export function hold(world, what, seconds, also = {}) {
  const events = [];
  const input = inputOf({ hold: what, ...also });
  const steps = Math.round(seconds * STEP_HZ);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, input);
    events.push(...world.events);
  }
  return events;
}

/** A world on the bare ground of level 1: its one blob rests at the start. */
export function restedWorld() {
  return makeWorld(BARE_1);
}

/** Move a blob so that its centre is at (x, y), keeping its shape. */
export function moveTo(blob, x, y) {
  const c = centreOf(blob);
  for (let i = 0; i <= blob.n; i++) {
    blob.x[i] += x - c.x;
    blob.y[i] += y - c.y;
  }
}

/** A world of `level` whose blob has been dropped at (x, y) and has come to rest near there. */
export function worldWithBlobAt(x, y, level = BARE_1) {
  const world = makeWorld(level);
  moveTo(world.blobs[0], x, y);
  hold(world, 'none', 2);
  world.steps = 0;
  return world;
}

/**
 * A world of `level` holding just these blobs, each [x, size] set down on the ground
 * at x and left to settle.
 */
export function worldWith(level, blobs) {
  const world = makeWorld(level);
  world.blobs.length = 0;
  for (const [x, size] of blobs) {
    adopt(world, makeBlob(x, level.terrain.tops.length && heightOn(level, x) + radiusOf(size), size));
  }
  hold(world, 'none', 1.5);
  world.steps = 0;
  return world;
}

function heightOn(level, x) {
  return Math.max(...level.terrain.tops.map((s) => {
    const t = (x - s.ax) / s.dx;
    return t >= 0 && t <= 1 ? s.ay + t * s.dy : -Infinity;
  }));
}

/** Flat ground 60 m long between two walls, for trying one thing at a time. */
export const FLAT_GROUND = [[[0, 14], [0, 0], [60, 0], [60, 14]]];

/** A flat level holding these things. */
export function flatWith(things) {
  return levelOf({ ground: FLAT_GROUND, things });
}

/** A world of `level` with one blob of `size` hanging still in the air, its centre at (x, y). */
export function worldWithBlobInAir(level, x, y, size = 1) {
  const world = makeWorld(level);
  world.blobs.length = 0;
  adopt(world, makeBlob(x, y, size));
  return world;
}

/** The lowest point of a blob's skin. */
export function bottomOf(blob) {
  return Math.min(...blob.y.subarray(0, blob.n));
}

/** Width and height of the blob's ring, along the level's axes. */
export function sizeOf(blob) {
  const xs = Array.from(blob.x.subarray(0, blob.n));
  const ys = Array.from(blob.y.subarray(0, blob.n));
  return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

export function speedOf(blob) {
  const v = velocityOf(blob);
  return Math.hypot(v.x, v.y);
}

export { centreOf, kick, radiusOf, velocityOf };
