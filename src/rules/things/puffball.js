// A puffball: a springy cushion on the ground. It catches a blob that comes down on
// it, by every point of the blob's skin that sinks in, and when the blob has come to
// a stop it throws it back up faster than it came. So each bounce is higher than
// the one before, up to the height the puffball can throw.
//   { kind: 'puffball', x: 12, width: 2.4, lift: 4 }
// x is its middle, `lift` about how high above the ground it throws at most, metres.

import { DT, GRAVITY } from '../constants.js';
import { kick, velocityOf } from '../softbody.js';
import { heightAt } from '../terrain.js';

/** How high the cushion stands above the ground in its middle, metres. */
export const PUFFBALL_HEIGHT = 0.5;
/** How hard the cushion pushes back, N per metre of skin and metre of depth. */
const STIFFNESS = 700;
/** The share of a push that lands on the point of skin it came through: what flattens the blob. */
const LOCAL = 0.2;
/** A blob is thrown back this many times as fast as it came, and this much faster still, m/s. */
const GAIN = 1.2;
const BONUS = 2.2;
/** The cushion throws a blob only when it has sunk this deep, metres. */
const HOLD = 0.1;

/**
 * The top of the cushion over x: a dome, highest in the middle, down to the ground at its
 * rim. Beside the puffball there is no cushion at all.
 */
export function domeAt(thing, x) {
  const u = (x - thing.x) / (thing.width / 2);
  return Math.abs(u) >= 1 ? -Infinity : thing.y + PUFFBALL_HEIGHT * (1 - u * u);
}

// The cushion pushes up on every point of the skin that is in it, by how deep the point is.
// Part of each push lands on that point and flattens the blob; the rest slows the whole body.
// @returns how deep the deepest point is
function cushion(thing, blob) {
  const strength = STIFFNESS * ((2 * Math.PI * blob.radius) / blob.n) * DT;
  let deepest = 0;
  let whole = 0;
  for (let i = 0; i < blob.n; i++) {
    const depth = domeAt(thing, blob.x[i]) - blob.y[i];
    if (depth <= 0) continue;
    blob.vy[i] += (LOCAL * strength * depth) / blob.mass[i];
    whole += (1 - LOCAL) * strength * depth;
    blob.contacts++;
    deepest = Math.max(deepest, depth);
  }
  if (whole > 0) kick(blob, 0, whole / blob.size);
  return deepest;
}

// A blob in the cushion is remembered by how fast it came down; once it has stopped it is
// thrown, and it is not thrown again before it has come down again.
function catchAndThrow(thing, world, blob) {
  const falling = -velocityOf(blob).y;
  if (blob.caughtAt !== world.steps - 1) blob.cameDown = 0;
  blob.caughtAt = world.steps;
  if (falling > 0) {
    blob.cameDown = Math.max(blob.cameDown ?? 0, falling);
    blob.pressed = cushion(thing, blob);
  } else if (blob.cameDown !== null && blob.pressed >= HOLD) {
    const speed = Math.min(thing.fastest, blob.cameDown * GAIN + BONUS);
    kick(blob, 0, speed + falling);
    blob.cameDown = null;
    world.events.push({ type: 'bounce', blob: blob.id, x: thing.x, y: thing.top, speed });
  }
  return blob.pressed ?? 0;
}

function isOver(thing, blob) {
  for (let i = 0; i < blob.n; i++) if (domeAt(thing, blob.x[i]) > blob.y[i]) return true;
  return false;
}

export const puffball = {
  place(spec, world) {
    const ground = heightAt(world.level.terrain, spec.x);
    return {
      kind: 'puffball',
      x: spec.x,
      width: spec.width ?? 2.4,
      y: ground,
      top: ground + PUFFBALL_HEIGHT,
      /** The speed of its highest throw, m/s. */
      fastest: Math.sqrt(2 * GRAVITY * ((spec.lift ?? 4) + PUFFBALL_HEIGHT)),
      /** How far the cushion is pressed in, metres: for the drawing. */
      press: 0,
    };
  },

  /** Before the blobs move: catch the ones in the cushion, throw the ones it has stopped. */
  before(thing, world) {
    let press = 0;
    for (const blob of world.blobs) {
      if (isOver(thing, blob)) press = Math.max(press, catchAndThrow(thing, world, blob));
    }
    thing.press = Math.min(press, PUFFBALL_HEIGHT);
  },
};
