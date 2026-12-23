// What grows on the ground, moving: each plant is a stem on a spring. It hangs the
// way gravity pulls when the world tilts, is pushed over by a blob that rolls
// through it, shakes when the world is bumped and settles again. Plants are
// scenery: the rules know nothing of them. plantBeds.js grows them from the level,
// plantArt.js draws them.

import { clamp } from './ink.js';

/** How hard a stem pulls back to where it should be, and how fast its swing dies. */
const SPRING = { stiffness: 85, damping: 5.5 };

/** The longest step of the spring, seconds: a slow page takes several. */
const MAX_STEP = 1 / 40;

/** How far a blob standing right on a plant pushes it over, radians. */
const PRESS = 1.25;

// How far a plant is pushed over by the blobs on it: -1 to 1, away from the blob.
function pressOf(plant, feet) {
  let press = 0;
  for (const foot of feet) {
    const dx = plant.x - foot.x;
    const reach = foot.reach + 0.35;
    if (Math.abs(dx) > reach || plant.y > foot.y + 0.5 || plant.y + plant.height < foot.y - 0.3) continue;
    press += Math.sign(dx || 1) * (1 - Math.abs(dx) / reach);
  }
  return clamp(press, -1, 1);
}

/**
 * Move the plants on by dt seconds.
 * @param {{min: number, max: number}} span  only plants in view are moved
 * @param {{tilt: number, time: number, feet: {x: number, y: number, reach: number}[]}} around  the tilt of the
 *   world, the time of the view and where the blobs touch down
 * @param {boolean} still  true when the player asked for less motion: plants keep still
 */
export function updatePlants(plants, span, around, dt, still) {
  const hang = Math.sin(around.tilt);
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP));
  const step = dt / steps;
  for (const plant of plants) {
    if (plant.x < span.min || plant.x > span.max) continue;
    if (still) {
      plant.bend = 0;
      plant.speed = 0;
      continue;
    }
    const breeze = 0.05 * Math.sin(around.time * 1.6 + plant.phase);
    const target = plant.flex * hang + PRESS * pressOf(plant, around.feet) + breeze;
    for (let i = 0; i < steps; i++) {
      plant.speed += (SPRING.stiffness * (target - plant.bend) - SPRING.damping * plant.speed) * step;
      plant.bend += plant.speed * step;
    }
  }
}

/**
 * The world was bumped, or something landed: plants shake. With `at` only those near that
 * place are thrown, away from it; without, every plant is, each its own way.
 * @param {number} power  0 to 1
 * @param {{x: number, reach: number}} [at]
 */
export function shakePlants(plants, power, at = null) {
  for (const plant of plants) {
    if (!at) plant.speed += 7 * power * plant.twitch;
    else if (Math.abs(plant.x - at.x) < at.reach) plant.speed += 6 * power * Math.sign(plant.x - at.x || 1) * (1 - Math.abs(plant.x - at.x) / at.reach);
  }
}

/** Where the tip of a stem of this length is, and the point its curve bows through. */
export function stemOf(plant, length, lean = 0) {
  const angle = clamp(plant.lean + lean + plant.bend, -1.5, 1.5);
  return {
    angle,
    tip: [plant.x + Math.sin(angle) * length, plant.y + Math.cos(angle) * length],
    bow: [plant.x + Math.sin(angle * 0.25) * length * 0.55, plant.y + Math.cos(angle * 0.25) * length * 0.55],
  };
}
