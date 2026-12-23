// Who lives in the world. Four kinds of animal, each with a habit of its own:
//   tuck    a round burrower under a leaf: ducks into the ground when a blob comes near
//   flit    a small flier that perches on the ground: takes off and keeps away from a blob
//   gawp    a long-necked stander with one big eye: watches the nearest blob and shuffles after it
//   dawdle  a slow crawler with a house on its back: goes its own way, whatever rolls by
// All of them feel the world too: they slide and cling when it tilts, and hop, duck
// or take off when it is bumped. They are scenery: blobs pass them as if they were
// air, and the rules know nothing of them. creatureHomes.js settles them in a level,
// creatureArt.js draws them.

import { centreOf } from '../rules/softbody.js';
import { heightAt } from '../rules/terrain.js';
import { FLIGHT } from './creatureHomes.js';
import { clamp, ease } from './ink.js';

/** How far downhill each kind slides when the world is at full tilt, metres. */
const SLIDE = { tuck: 0.12, flit: 0.3, gawp: 0.7, dawdle: 0.45 };

/** How high a bump throws each kind, metres a second. */
const HOP = { tuck: 2.6, flit: 0, gawp: 2.1, dawdle: 1.2 };

const GRAVITY = 10;

// The blob nearest to a creature: how far, and which way.
function nearestTo(creature, world) {
  let nearest = { dist: Infinity, dx: 0, dy: 0 };
  for (const blob of world.blobs) {
    const c = centreOf(blob);
    const dx = c.x - creature.x;
    const dy = c.y - (heightAt(world.level.terrain, creature.x) + creature.lift + 0.2);
    const dist = Math.max(0, Math.hypot(dx, dy) - blob.radius);
    if (dist < nearest.dist) nearest = { dist, dx, dy };
  }
  return nearest;
}

// Wary while the reason lasts and for a while after: 0 to 1, eased.
function wariness(creature, alarmed, stay, dt) {
  creature.wary = alarmed ? stay : Math.max(0, creature.wary - dt);
  creature.hide = ease(creature.hide, creature.wary > 0 ? 1 : 0, creature.wary > 0 ? 0.05 : 0.22, dt);
}

function lookAt(creature, near, dt) {
  const far = Math.hypot(near.dx, near.dy) || 1;
  const seen = near.dist < 9;
  creature.look.x = ease(creature.look.x, seen ? near.dx / far : 0, 0.1, dt);
  creature.look.y = ease(creature.look.y, seen ? near.dy / far : 0, 0.1, dt);
}

function walkTo(creature, target, speed, dt) {
  const to = clamp(target, creature.range[0], creature.range[1]) - creature.x;
  const step = clamp(to, -speed * dt, speed * dt);
  creature.x += step;
  creature.walked += Math.abs(step);
  if (Math.abs(to) > 0.05) creature.facing = Math.sign(to);
}

/** What each kind does with a blob nearby: its habit. */
const HABITS = {
  // Hides: down under its leaf when a blob is within reach, and up again a moment after it has gone.
  tuck(creature, near, dt) {
    wariness(creature, near.dist < 2.3, 0.9, dt);
    lookAt(creature, near, dt);
  },
  // Flees: off the ground and away from the blob, back to its perch when the coast is clear.
  flit(creature, near, dt) {
    wariness(creature, near.dist < 2.6 || creature.startle > 0, 1.3, dt);
    const away = near.dx > 0 ? -1 : 1;
    if (creature.wary > 0 && near.dist < 4) creature.facing = away;
    const flutter = 0.25 * Math.sin(creature.clock * 3.1);
    // It keeps a wing's width from the rock on either side, and under the roof.
    const across = clamp(creature.facing * FLIGHT.across + flutter, creature.airRoom[0] + 0.35, creature.airRoom[1] - 0.35);
    creature.air.x = ease(creature.air.x, creature.hide * across, 0.25, dt);
    creature.air.y = ease(creature.air.y, creature.hide * (Math.min(FLIGHT.up, creature.headroom - 0.6) + flutter), 0.2, dt);
    lookAt(creature, near, dt);
  },
  // Watches and follows: its eye never leaves the nearest blob, and it shuffles after it, not too close.
  gawp(creature, near, dt) {
    lookAt(creature, near, dt);
    const follows = near.dist > 1.3 && near.dist < 7;
    const stand = follows ? creature.x + near.dx - Math.sign(near.dx) * 1.5 : creature.x;
    walkTo(creature, stand, 0.75, dt);
    if (near.dist < 9 && Math.abs(near.dx) > 0.2) creature.facing = Math.sign(near.dx);
  },
  // Minds its own business: crawls to one end of its patch, munches, crawls back. No blob changes
  // that, and no tilt: on a leaning world it only holds on harder and crawls slower. A bump is
  // the one thing that sends its head in, for a moment.
  dawdle(creature, near, dt) {
    wariness(creature, creature.startle > 0, 0.4, dt);
    const [from, to] = creature.range;
    const lap = (creature.clock * 0.11) % 2;
    const along = lap < 1 ? lap : 2 - lap;
    const eased = along * along * (3 - 2 * along);
    if (creature.hide < 0.3) walkTo(creature, from + eased * (to - from), 0.2 * (1 - 0.55 * creature.cling), dt);
  },
};

// What the world itself does to every creature: it slides when the ground leans, and comes down after a hop.
function feelWorld(creature, world, dt) {
  const lean = Math.sin(world.tilt);
  creature.slide = ease(creature.slide, SLIDE[creature.kind] * lean * 2, 0.25, dt);
  creature.cling = ease(creature.cling, clamp(Math.abs(lean) * 2.4, 0, 1), 0.12, dt);
  creature.startle = Math.max(0, creature.startle - dt);
  creature.liftSpeed -= GRAVITY * dt;
  creature.lift = Math.max(0, creature.lift + creature.liftSpeed * dt);
  if (creature.lift === 0) creature.liftSpeed = 0;
}

/**
 * Move the creatures on by dt seconds.
 * @param {boolean} still  true when the player asked for less motion: creatures keep still
 */
export function updateCreatures(creatures, world, dt, still) {
  if (still) return;
  for (const creature of creatures) {
    creature.clock += dt;
    feelWorld(creature, world, dt);
    HABITS[creature.kind](creature, nearestTo(creature, world), dt);
  }
}

/** The world was bumped: every creature is thrown, and startled. @param {number} power  0 to 1 */
export function startleCreatures(creatures, power) {
  for (const creature of creatures) {
    creature.startle = 0.9;
    if (creature.lift === 0) creature.liftSpeed = HOP[creature.kind] * power;
  }
}

/* ---------- drawing ---------- */
