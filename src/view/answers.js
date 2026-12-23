// What the picture answers to what happened in the world: dust at a landing, a
// shake at a bump, bits and a number at a berry, a face for each blob. One answer
// for each kind of event; the view is changed, the world never.

import { FLAG_HEIGHT } from '../rules/constants.js';
import { centreOf } from '../rules/softbody.js';
import { closestSurface, heightAt } from '../rules/terrain.js';
import { feedActor, hugActor, landActor } from './actor.js';
import { joltCamera } from './camera.js';
import { startleCreatures } from './creatures.js';
import { BURSTS, burstBits, floatNumber, hopTicks, puffDust } from './effects.js';
import { clamp } from './ink.js';
import { shakePlants } from './plants.js';
import { actorOf, findBlob, resetView } from './view.js';

/** A landing slower than this raises no dust, m/s; one this fast raises the most. */
const DUST_SPEED = { min: 1.2, full: 7 };

function groundUnder(world, blob) {
  const c = centreOf(blob);
  return closestSurface(world.level.terrain, c.x, c.y);
}

const ANSWERS = {
  bump(view, world, event) {
    joltCamera(view.camera, event.power);
    if (!view.calm) shakePlants(view.plants, event.power);
    if (!view.calm) startleCreatures(view.creatures, event.power);
    const floor = (x) => Math.max(heightAt(world.level.terrain, x), world.level.terrain.lowest);
    hopTicks(view.effects, floor, view.camera.x, event.power);
    for (const blob of world.blobs.filter((candidate) => event.thrown.includes(candidate.id))) {
      puffDust(view.effects, groundUnder(world, blob), 0.3 + 0.5 * event.power);
    }
  },
  land(view, world, event) {
    const blob = findBlob(world, event.blob);
    if (!blob) return;
    landActor(actorOf(view, blob), event.speed);
    if (event.speed < DUST_SPEED.min) return;
    const strength = clamp(event.speed / DUST_SPEED.full, 0, 1);
    puffDust(view.effects, groundUnder(world, blob), strength);
    if (!view.calm) shakePlants(view.plants, strength, { x: centreOf(blob).x, reach: blob.radius + 1.6 });
  },
  eat(view, world, event) {
    const blob = findBlob(world, event.blob);
    if (blob) feedActor(actorOf(view, blob));
    burstBits(view.effects, event.x, event.y, { count: 10, speed: 2.4, spread: 1, colours: BURSTS.jam });
    floatNumber(view.effects, event.x, event.y + 0.4, '+1');
  },
  split(view, world, event) {
    burstBits(view.effects, event.x, event.y, { count: 6 + 4 * event.size, speed: 3.2, spread: 1, colours: BURSTS.jam });
  },
  join(view, world, event) {
    const blob = findBlob(world, event.blob);
    if (blob) hugActor(actorOf(view, blob));
    burstBits(view.effects, event.x, event.y, { count: 8, speed: 1.6, spread: 1, colours: BURSTS.jam });
  },
  lost() {},
  bounce(view, world, event) {
    const strength = clamp(event.speed / 9, 0.2, 1);
    burstBits(view.effects, event.x, event.y, { count: Math.round(4 + 8 * strength), speed: 1.2 + 2 * strength, spread: 0.8, colours: BURSTS.spores });
  },
  sting(view, world, event) {
    const blob = findBlob(world, event.blob);
    if (blob) landActor(actorOf(view, blob), DUST_SPEED.full);
    joltCamera(view.camera, 0.35);
    burstBits(view.effects, event.x, event.y, { count: 14, speed: 3.4, spread: 1, colours: BURSTS.jam });
    floatNumber(view.effects, event.x, event.y + 0.6, '\u22121');
  },
  open(view, world, event) {
    joltCamera(view.camera, 0.5);
    puffDust(view.effects, { x: event.x, y: event.y, nx: 0, ny: 1 }, 1);
  },
  home(view, world, event) {
    const { flag } = world.level;
    const shape = view.shapes.get(event.blob);
    if (shape) view.leaving.push({ from: shape, blob: { ...shape, x: shape.x.slice(), y: shape.y.slice() }, age: 0 });
    burstBits(view.effects, flag.x, flag.y + FLAG_HEIGHT * 0.8, { count: 10 + 6 * event.size });
    floatNumber(view.effects, flag.x, flag.y + FLAG_HEIGHT + 0.5, `+${event.size}`);
  },
  startover(view) {
    resetView(view);
  },
  finish() {},
};

/**
 * Answer what happened in a step of the world. Call after every step, before the next.
 * @param {import('../rules/world.js').WorldEvent[]} events
 */
export function answerEvents(view, world, events) {
  for (const event of events) ANSWERS[event.type](view, world, event);
}
