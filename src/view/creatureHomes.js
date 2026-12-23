// Where the creatures live: grown from the level by a seeded rule, the same on
// every visit. They settle on open ground, away from berries, things and the flag,
// with air above them; a flier also learns how high it may go before rock begins.

import { heightAt, isSolid } from '../rules/terrain.js';
import { makeRandom } from './ink.js';
import { berryGround, takenBy } from './plantBeds.js';

/** One creature about every this many metres of ground. */
const SPACING = 6.5;

/**
 * @param {string} kind
 * @param {number} x  where it lives
 * @param {[number, number]} range  how far it may wander, metres
 */
function makeCreature(kind, x, range, seed, air) {
  return {
    kind,
    home: x,
    range,
    seed,
    /** How much open air is over its home, metres: a flier keeps under the roof. */
    headroom: air.headroom,
    /** How far to the left and to the right of its home the air is open, metres: a flier keeps out of the rock. */
    airRoom: air.room,
    /** Where it stands now, along the ground, and how far the tilt has slid it. */
    x,
    slide: 0,
    /** Height above the ground, and how fast that changes: a hop, a flight. */
    lift: 0,
    liftSpeed: 0,
    /** Where it flies, for those that fly: metres from home. */
    air: { x: 0, y: 0 },
    /** 1 looks right, -1 left. */
    facing: seed % 2 ? 1 : -1,
    /** Where its eyes are turned: a unit vector toward what it watches. */
    look: { x: 0, y: 0 },
    /** 0 at ease, 1 fully hidden, tucked in or away. */
    hide: 0,
    /** Seconds it stays wary after the reason is gone. */
    wary: 0,
    /** Seconds of wide eyes after a bump. */
    startle: 0,
    /** How hard it holds on while the world leans, 0 to 1. */
    cling: 0,
    /** Its own time: drives steps, wing beats and the crawl. */
    clock: seed * 1.7,
    /** How far it has walked: turns the legs. */
    walked: 0,
  };
}

// Flat stretches of ground inside the level with room to live on, as [from, to].
function roomsIn(groundRuns, taken, terrain) {
  const rooms = [];
  for (const run of groundRuns) {
    for (let i = 1; i < run.length; i++) {
      const [ax, ay] = run[i - 1];
      const [bx, by] = run[i];
      const from = Math.max(ax, terrain.minX) + 0.8;
      const to = Math.min(bx, terrain.maxX) - 0.8;
      const flat = Math.abs(by - ay) < 0.02 * Math.abs(bx - ax) + 1e-9;
      if (flat && to - from > 0.8) rooms.push(...freeParts([from, to], taken));
    }
  }
  return rooms.filter(([from, to]) => to - from > 0.8);
}

// A stretch with the taken parts cut out of it.
function freeParts(stretch, taken) {
  let parts = [stretch];
  for (const [from, to] of taken) {
    parts = parts.flatMap(([a, b]) => [[a, Math.min(b, from - 0.5)], [Math.max(a, to + 0.5), b]]).filter(([a, b]) => b > a);
  }
  return parts;
}

/** How high a creature looks for a roof over its home, metres. */
const SKY = 5;

// The open air over a point of the ground, metres, up to the SKY.
function headroomAt(terrain, x) {
  const floor = heightAt(terrain, x);
  for (let up = 0.4; up < SKY; up += 0.2) {
    if (isSolid(terrain, x, floor + up)) return up;
  }
  return SKY;
}

/** How far a flier goes from its perch, metres to the side and up. */
export const FLIGHT = { across: 2.2, up: 2.3 };

// How far from x the air stays open to one side (-1 left, 1 right), at the heights a flier flies at.
function openTo(terrain, x, side, headroom) {
  const floor = heightAt(terrain, x);
  const heights = [0.5, 0.5 * (0.5 + headroom), Math.min(FLIGHT.up, headroom) - 0.1];
  for (let far = 0.2; far <= FLIGHT.across + 0.4; far += 0.2) {
    if (heights.some((up) => isSolid(terrain, x + side * far, floor + up))) return far - 0.2;
  }
  return FLIGHT.across + 0.4;
}

// The open air around a home: over it, and to both sides.
function airAt(terrain, x) {
  const headroom = headroomAt(terrain, x);
  return { headroom, room: [-openTo(terrain, x, -1, headroom), openTo(terrain, x, 1, headroom)] };
}

/**
 * Settle the creatures of a level: the kinds of its region, in turn, along its flat ground.
 * @param {import('../rules/levels.js').Level} level
 * @param {number[][][]} groundRuns
 * @param {import('./regions.js').Region} region
 */
export function settleCreatures(level, groundRuns, region) {
  const random = makeRandom(level.id * 977 + 13);
  const creatures = [];
  let turn = Math.floor(random() * region.creatures.length);
  // Not under the things of the level, and not where a berry hangs low: they stand clear of both.
  const taken = [...takenBy(level), ...berryGround(level, 0.4)];
  for (const [from, to] of roomsIn(groundRuns, taken, level.terrain)) {
    const count = Math.max(1, Math.round((to - from) / SPACING));
    for (let i = 0; i < count; i++) {
      const x = from + ((i + 0.3 + random() * 0.4) / count) * (to - from);
      // Not at the very start: the blob should meet them, not sit on one.
      if (Math.abs(x - level.startX) < 2) continue;
      const kind = region.creatures[turn++ % region.creatures.length];
      creatures.push(makeCreature(kind, x, [Math.max(from, x - 3), Math.min(to, x + 3)], creatures.length + level.id, airAt(level.terrain, x)));
    }
  }
  return creatures;
}
