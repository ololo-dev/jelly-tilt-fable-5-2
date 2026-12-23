// What becomes of a blob at the end of a step: one that touches a berry eats it,
// one that fell out of the level is lost, one that reached the flag is home. Part
// of one fixed step: see world.js for the order of things.

import { BERRY_RADIUS, FLAG_HEIGHT, FLAG_REACH, LOST_DEPTH } from './constants.js';
import { isInside, nearestOnSkin } from './crowd.js';
import { centreOf, radiusOf, resize, restRadiusOf } from './softbody.js';

function touches(blob, centre, berry) {
  const reach = restRadiusOf(blob) * 1.6 + BERRY_RADIUS;
  if (Math.abs(berry.x - centre.x) > reach || Math.abs(berry.y - centre.y) > reach) return false;
  return isInside(blob, berry.x, berry.y) || nearestOnSkin(blob, berry.x, berry.y).distance < BERRY_RADIUS;
}

// A blob that touches a berry eats it and is one bigger: it fills out from the size it has.
export function eatBerries(world) {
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
export function sortOut(world) {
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
