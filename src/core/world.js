// One level in play: the tilt, the bump, the berries, the split and the
// gather, the blobs lost and the blobs come home, and the clock.

import {
  BERRY_RADIUS,
  BLOB_DIAMETER,
  BUMP_CHARGE_SECONDS,
  BUMP_SPEED,
  FINISH_DISTANCE,
  LOST_DEPTH,
  STEP_SECONDS,
  TILT_SECONDS,
} from './constants.js';
import { blobCentre, createBlob, shove, touches } from './blob.js';
import { burst, join, stepCrowd } from './crowd.js';
import { gravityFor } from './lean.js';
import { createTerrain, heightAt, inBox } from './terrain.js';
import { actThings, placeThings } from './things/index.js';

export const FLAG_HEIGHT = 2;
export const NO_KEYS = Object.freeze({ left: false, right: false, split: false, gather: false });

const SETTLE_STEPS = 240; // the blob sinks into its resting shape before play begins
const LEAN_PER_STEP = STEP_SECONDS / TILT_SECONDS;
const CHARGE_PER_STEP = STEP_SECONDS / BUMP_CHARGE_SECONDS;
const GATE_TOUCH = 0.08; // how near a stone a blob's skin must come to lean on it

function restingBlob(terrain, x) {
  const blobs = [createBlob(x, heightAt(terrain, x) + BLOB_DIAMETER / 2)];
  for (let i = 0; i < SETTLE_STEPS; i++) stepCrowd(blobs, terrain, gravityFor(0), STEP_SECONDS);
  return blobs;
}

export function createWorld(level) {
  const terrain = createTerrain(level);
  return {
    level,
    terrain,
    flag: { x: level.flagX, y: heightAt(terrain, level.flagX) },
    blobs: restingBlob(terrain, level.startX),
    berries: level.berries.map(([x, y]) => ({ x, y, eaten: false })),
    things: placeThings(level, terrain),
    lean: 0, // -1 full tilt left, 1 full tilt right
    charge: 0, // 0 to 1
    steps: 0, // since the level started
    clockSteps: 0, // since the first key
    bumps: 0,
    eaten: 0, // berries
    arrived: 0, // singles come home
    lost: 0, // singles fallen out of the level
    jolt: null, // the last bump: { step, strength, thrown }
    splitHeld: false,
    finished: false,
  };
}

function approach(value, target, most) {
  return value + Math.min(most, Math.max(-most, target - value));
}

function bump(world) {
  const grounded = world.blobs.filter((blob) => blob.grounded);
  for (const blob of grounded) shove(blob, 0, BUMP_SPEED * world.charge);
  world.jolt = { step: world.steps, strength: world.charge, thrown: grounded.length > 0 };
  world.bumps += 1;
  world.charge = 0;
}

function chargeOrBump(world, held) {
  if (held.left && held.right) world.charge = Math.min(1, world.charge + CHARGE_PER_STEP);
  else if (world.charge > 0) bump(world);
}

/** Split is one press: holding the key does not split again. */
function splitOnPress(world, held) {
  if (held.split && !world.splitHeld) world.blobs = world.blobs.flatMap(burst);
  world.splitHeld = held.split;
}

/** Blobs that touch join, and so do the blobs that touch those: a row of three makes one. */
function gather(world, touching) {
  const takenBy = new Map();
  const keeperOf = (blob) => (takenBy.has(blob) ? keeperOf(takenBy.get(blob)) : blob);
  for (const pair of touching) {
    const [a, b] = pair.map(keeperOf);
    if (a === b) continue;
    const [keeper, other] = a.size >= b.size ? [a, b] : [b, a];
    join(keeper, other);
    takenBy.set(other, keeper);
  }
  world.blobs = world.blobs.filter((blob) => !takenBy.has(blob));
}

function eatBerries(world) {
  for (const berry of world.berries) {
    const eater = berry.eaten ? null : world.blobs.find((blob) => touches(blob, berry.x, berry.y, BERRY_RADIUS));
    if (!eater) continue;
    berry.eaten = true;
    eater.size += 1;
    world.eaten += 1;
  }
}

/** A gate gives way when a blob big enough leans on it. */
function openGates(world) {
  for (const stone of world.terrain.stones) {
    const bigEnough = world.blobs.filter((blob) => blob.size >= stone.opensFor);
    stone.open ||= bigEnough.some((blob) => blob.points.some((point) => inBox(stone, point.x, point.y, GATE_TOUCH)));
  }
}

/** How far a point is from the flag on its pole. */
export function distanceToFlag(world, x, y) {
  const onPole = Math.min(world.flag.y + FLAG_HEIGHT, Math.max(world.flag.y, y));
  return Math.sqrt((x - world.flag.x) * (x - world.flag.x) + (y - onPole) * (y - onPole));
}

/** Blobs at the flag have arrived, blobs far below the level are lost; both leave it. */
function sortBlobs(world) {
  const lostBelow = world.terrain.lowest - LOST_DEPTH;
  world.blobs = world.blobs.filter((blob) => {
    const centre = blobCentre(blob);
    const home = distanceToFlag(world, centre.x, centre.y) <= FINISH_DISTANCE;
    const lost = !home && centre.y < lostBelow;
    world.arrived += home ? blob.size : 0;
    world.lost += lost ? blob.size : 0;
    return !home && !lost;
  });
}

function anyKey(held) {
  return held.left || held.right || held.split || held.gather;
}

function tick(world, held) {
  world.steps += 1;
  if (world.clockSteps > 0 || anyKey(held)) world.clockSteps += 1;
  if (world.blobs.length > 0) return;
  if (world.arrived > 0) world.finished = true;
  else Object.assign(world, createWorld(world.level)); // the last one was lost: the level starts over
}

/**
 * Move the world one fixed step with the keys the player holds. Nothing
 * here touches a blob but gravity, the ground, the bump and other blobs.
 */
export function stepWorld(world, held) {
  const keys = world.finished ? NO_KEYS : held;
  world.lean = approach(world.lean, Number(keys.right) - Number(keys.left), LEAN_PER_STEP);
  if (world.finished) return;
  chargeOrBump(world, held);
  splitOnPress(world, held);
  const touching = stepCrowd(world.blobs, world.terrain, gravityFor(world.lean), STEP_SECONDS);
  if (held.gather) gather(world, touching);
  actThings(world);
  eatBerries(world);
  openGates(world);
  sortBlobs(world);
  tick(world, held);
}

/** Seconds on the level's clock. */
export function clockSeconds(world) {
  return world.clockSteps * STEP_SECONDS;
}

/** How many singles are still in the level, grown or not. */
export function singlesLeft(world) {
  return world.blobs.reduce((sum, blob) => sum + blob.size, 0);
}
