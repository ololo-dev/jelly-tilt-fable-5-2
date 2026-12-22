// One world: a level, its blobs and berries, the tilt and the bump. It advances only
// through stepWorld(world, input), one fixed step at a time, so a run can be replayed exactly.

import {
  BERRY_RADIUS, BUMP_SPEED, CHARGE_TIME, DT, FLAG_HEIGHT, FLAG_REACH,
  GRAVITY, LOST_DEPTH, MAX_TILT, MIN_CHARGE, START_OVER_AFTER, TILT_TIME,
} from './constants.js';
import { burst, isInside, join, nearestOnSkin, stepBlobs } from './crowd.js';
import { centreOf, isGrounded, kick, makeBlob, radiusOf, resize, restRadiusOf, stepBlob, velocityOf } from './softbody.js';
import { heightAt } from './terrain.js';
import { actThings, placeThings } from './things.js';

/**
 * What the player holds: the two sides of the world, split and gather. Nothing else goes in.
 * @typedef {{left: boolean, right: boolean, split: boolean, gather: boolean}} Input
 */

/**
 * What happened during the last step, for the drawing and the sound to answer.
 * @typedef {{type: 'bump', power: number, thrown: number[]}
 *   | {type: 'land', blob: number, speed: number}
 *   | {type: 'eat', blob: number, x: number, y: number, size: number}
 *   | {type: 'split', x: number, y: number, size: number}
 *   | {type: 'join', blob: number, x: number, y: number, size: number}
 *   | {type: 'lost', x: number, size: number}
 *   | {type: 'home', blob: number, x: number, y: number, size: number}
 *   | {type: 'sting', blob: number, x: number, y: number, size: number}
 *   | {type: 'open', x: number, y: number}
 *   | {type: 'startover'}
 *   | {type: 'finish', time: number}} WorldEvent
 */

/** @type {Input} */
export const IDLE = Object.freeze({ left: false, right: false, split: false, gather: false });

/** Shorter hops than this are rolling over a crease, not a landing. */
const LANDING_AIR_TIME = 0.08;
/** How long a new blob is left to sink into its resting shape before the level begins, seconds. */
const SETTLE_TIME = 6;

// A single set down on the ground at x and left alone until it rests there.
function restingBlob(level, x) {
  const blob = makeBlob(x, heightAt(level.terrain, x) + radiusOf(1));
  for (let i = 0; i < SETTLE_TIME / DT; i++) stepBlob(blob, level.terrain, 0, -GRAVITY, DT);
  return blob;
}

/** Take a blob into the world: it gets a number of its own, for the drawing to know it by. */
export function adopt(world, blob) {
  blob.id = world.nextId++;
  blob.airSteps = 0;
  world.blobs.push(blob);
  return blob;
}

/** A fresh world: one single rests on the ground at the level's start. */
export function makeWorld(level) {
  const world = {
    level,
    /** The solid world the blobs touch: the level's terrain, and any gate that stands in it. */
    terrain: level.terrain,
    /** The things of the level, as they are now. */
    things: [],
    /** Singles lost to thorns. */
    stung: 0,
    /** @type {(import('./softbody.js').Blob & {id: number, airSteps: number})[]} */
    blobs: [],
    nextId: 1,
    berries: level.berries.map((berry) => ({ ...berry, eaten: false })),
    /** Berries eaten so far. */
    eaten: 0,
    /** Singles that came home to the flag. */
    arrived: 0,
    /** Angle of the world, radians; positive when the right side is down. */
    tilt: 0,
    /** Charge of the bump, 0 to 1. */
    charge: 0,
    /** Steps both sides have been held together in a row. */
    chargeSteps: 0,
    /** Steps since the level began. */
    steps: 0,
    /** Steps on the clock: it starts with the first touch and stops when the level is finished. */
    clockSteps: 0,
    started: false,
    finished: false,
    bumps: 0,
    /** True while split is held: one press bursts once. */
    splitHeld: false,
    /** True while gather is held. */
    gathering: false,
    /** Steps the level has stood empty, every blob lost. */
    emptySteps: 0,
    /** @type {WorldEvent[]} */
    events: [],
  };
  world.things = placeThings(world);
  adopt(world, restingBlob(level, level.startX));
  return world;
}

/** Seconds on the level's clock. */
export function timeOf(world) {
  return world.clockSteps * DT;
}

/** Gravity in the level's own frame: it leans with the tilt. */
export function gravityOf(world) {
  return { x: GRAVITY * Math.sin(world.tilt), y: -GRAVITY * Math.cos(world.tilt) };
}

/** How many singles are still in the level, counting a grown blob by its size. */
export function leftOf(world) {
  return world.blobs.reduce((sum, blob) => sum + blob.size, 0);
}

function approach(value, target, maxChange) {
  return value + Math.min(maxChange, Math.max(-maxChange, target - value));
}

function swingTilt(world, input) {
  const side = Number(input.right) - Number(input.left);
  world.tilt = approach(world.tilt, side * MAX_TILT, (MAX_TILT / TILT_TIME) * DT);
}

function bump(world) {
  const power = world.charge;
  // The world jolts along its own "up"; only blobs standing on it are thrown.
  const standing = world.blobs.filter(isGrounded);
  for (const blob of standing) kick(blob, 0, BUMP_SPEED * power);
  world.bumps++;
  world.events.push({ type: 'bump', power, thrown: standing.map((blob) => blob.id) });
}

function chargeOrBump(world, input) {
  if (input.left && input.right) {
    world.chargeSteps++;
    world.charge = Math.min(1, (world.chargeSteps * DT) / CHARGE_TIME);
    return;
  }
  if (world.charge >= MIN_CHARGE) bump(world);
  world.chargeSteps = 0;
  world.charge = 0;
}

// One press of split: every grown blob bursts into its singles.
function splitOnPress(world, input) {
  const pressed = input.split && !world.splitHeld;
  world.splitHeld = input.split;
  if (!pressed) return;
  for (const blob of world.blobs.filter((candidate) => candidate.size > 1)) {
    const c = centreOf(blob);
    world.blobs.splice(world.blobs.indexOf(blob), 1);
    for (const single of burst(blob, world.terrain)) adopt(world, single);
    world.events.push({ type: 'split', x: c.x, y: c.y, size: blob.size });
  }
}

function noteLanding(world, blob, before) {
  if (!isGrounded(blob)) {
    blob.airSteps++;
    return;
  }
  if (blob.airSteps * DT > LANDING_AIR_TIME) {
    world.events.push({ type: 'land', blob: blob.id, speed: Math.max(0, -(before.x * blob.nx + before.y * blob.ny)) });
  }
  blob.airSteps = 0;
}

// Moves every blob one step. @returns the pairs that touched one another
function moveBlobs(world) {
  const before = world.blobs.map(velocityOf);
  const g = gravityOf(world);
  const touching = stepBlobs(world.blobs, world.terrain, g.x, g.y, DT);
  world.blobs.forEach((blob, i) => noteLanding(world, blob, before[i]));
  return touching;
}

// While gather is held, blobs that touch join; each blob joins once in a step.
function gather(world, touching) {
  const gone = new Set();
  for (const [i, j] of touching) {
    const a = world.blobs[i];
    const b = world.blobs[j];
    if (gone.has(a) || gone.has(b)) continue;
    gone.add(a).add(b);
    const joined = adopt(world, join(a, b));
    const c = centreOf(joined);
    world.events.push({ type: 'join', blob: joined.id, x: c.x, y: c.y, size: joined.size });
  }
  world.blobs = world.blobs.filter((blob) => !gone.has(blob));
}

function touches(blob, centre, berry) {
  const reach = restRadiusOf(blob) * 1.6 + BERRY_RADIUS;
  if (Math.abs(berry.x - centre.x) > reach || Math.abs(berry.y - centre.y) > reach) return false;
  return isInside(blob, berry.x, berry.y) || nearestOnSkin(blob, berry.x, berry.y).distance < BERRY_RADIUS;
}

// A blob that touches a berry eats it and is one bigger: it fills out from the size it has.
function eatBerries(world) {
  for (const blob of world.blobs) {
    const centre = centreOf(blob);
    for (const berry of world.berries) {
      if (berry.eaten || !touches(blob, centre, berry)) continue;
      berry.eaten = true;
      world.eaten++;
      resize(blob, blob.size + 1, restRadiusOf(blob) / radiusOf(blob.size + 1));
      world.events.push({ type: 'eat', blob: blob.id, x: berry.x, y: berry.y, size: blob.size });
    }
  }
}

/** Distance from a blob's centre to the flag pole of the level. */
export function distanceToFlag(level, blob) {
  const { flag } = level;
  const c = centreOf(blob);
  const alongPole = Math.min(FLAG_HEIGHT, Math.max(0, c.y - flag.y));
  return Math.hypot(c.x - flag.x, c.y - flag.y - alongPole);
}

// Blobs that fell out of the level are lost; blobs that reached the flag are home.
function sortOut(world) {
  const { level } = world;
  const stay = [];
  for (const blob of world.blobs) {
    const c = centreOf(blob);
    if (c.y < level.terrain.lowest - LOST_DEPTH) {
      world.events.push({ type: 'lost', x: c.x, size: blob.size });
    } else if (distanceToFlag(level, blob) <= FLAG_REACH) {
      world.arrived += blob.size;
      world.events.push({ type: 'home', blob: blob.id, x: c.x, y: c.y, size: blob.size });
    } else {
      stay.push(blob);
    }
  }
  world.blobs = stay;
}

// With no blob left the level is over: finished if any came home, started over if all were lost.
function closeIfEmpty(world) {
  if (world.blobs.length > 0 || world.finished) return;
  if (world.arrived > 0) {
    world.finished = true;
    world.events.push({ type: 'finish', time: timeOf(world) });
    return;
  }
  world.emptySteps++;
  if (world.emptySteps * DT < START_OVER_AFTER) return;
  Object.assign(world, makeWorld(world.level));
  // This step still counts itself: the fresh world begins at step 0 with the next one.
  world.steps = -1;
  world.events.push({ type: 'startover' });
}

// The clock starts with the first touch of the world and stops when the level is finished.
function runClock(world, held) {
  if (held.left || held.right || held.split || held.gather) world.started = true;
  if (world.started && !world.finished) world.clockSteps++;
}

/**
 * Advance the world by one fixed step.
 * @param {ReturnType<typeof makeWorld>} world
 * @param {Input} input
 */
export function stepWorld(world, input) {
  world.events.length = 0;
  const held = world.finished ? IDLE : input;
  runClock(world, held);
  world.gathering = held.gather;
  swingTilt(world, held);
  actThings(world, 'before');
  chargeOrBump(world, held);
  splitOnPress(world, held);
  const touching = moveBlobs(world);
  if (held.gather) gather(world, touching);
  actThings(world, 'after');
  eatBerries(world);
  sortOut(world);
  closeIfEmpty(world);
  world.steps++;
}
