// What the player's hands do to the world: the two sides swing its tilt, and both
// together charge the bump that throws what stands on it. Part of one fixed step:
// see world.js for the order of things.

import { BUMP_SPEED, CHARGE_TIME, DT, MAX_TILT, MIN_CHARGE, TILT_TIME } from './constants.js';
import { isGrounded, kick } from './softbody.js';

function approach(value, target, maxChange) {
  return value + Math.min(maxChange, Math.max(-maxChange, target - value));
}

export function swingTilt(world, input) {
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

export function chargeOrBump(world, input) {
  if (input.left && input.right) {
    world.chargeSteps++;
    world.charge = Math.min(1, (world.chargeSteps * DT) / CHARGE_TIME);
    return;
  }
  if (world.charge >= MIN_CHARGE) bump(world);
  world.chargeSteps = 0;
  world.charge = 0;
}
