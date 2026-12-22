// One frame of the game: the layers, back to front. The view keeps its own
// state (camera, faces, particles) and reads the world without ever changing it.

import { FLAG_HEIGHT } from '../rules/constants.js';
import { centreOf } from '../rules/softbody.js';
import { closestSurface, heightAt } from '../rules/terrain.js';
import { gravityOf } from '../rules/world.js';
import { CHEER_FACE, feedActor, landActor, makeActor, updateActor } from './actor.js';
import { drawBerries } from './berryArt.js';
import { drawBlob, drawPointer } from './blobArt.js';
import { enterWorld, followWorld, joltCamera, makeCamera, resetCamera, resizeCamera } from './camera.js';
import { BURSTS, burstBits, drawEffects, floatNumber, hopTicks, makeEffects, puffDust, updateEffects } from './effects.js';
import { clamp, ease } from './ink.js';
import { buildScenery, drawBackdrop, drawFlag, drawGround, drawSky } from './scenery.js';
import { drawThings, makeThingArt, updateThingArt } from './thingArt.js';

/** A landing slower than this raises no dust, m/s; one this fast raises the most. */
const DUST_SPEED = { min: 1.2, full: 7 };
/** A blob that has come home is drawn in to the flag for this long, seconds. */
const LEAVE_TIME = 0.45;

export function makeView(level) {
  return {
    scenery: buildScenery(level),
    camera: makeCamera(),
    /** The face of each blob, by the blob's number. @type {Map<number, ReturnType<typeof makeActor>>} */
    actors: new Map(),
    effects: makeEffects(),
    /** What the drawing remembers of each thing of the level. */
    props: makeThingArt(level.things),
    /** The shape each blob had in the last picture, kept for the ones that leave. @type {Map<number, object>} */
    shapes: new Map(),
    /** Blobs that have come home, on their way into the flag. */
    leaving: [],
    /** Seconds the view has been running: drives sway, boil and blinks. */
    time: 0,
    /** 0 while playing, rising to 1 once the level is finished. */
    cheer: 0,
    /** How many blobs are out of view and shown by an arrow at the edge. */
    pointed: 0,
  };
}

/** Fit the view to a canvas of this many CSS pixels. */
export function resizeView(view, width, height) {
  resizeCamera(view.camera, width, height);
}

/** The level starts over: forget the leftovers of the last run. */
export function resetView(view) {
  resetCamera(view.camera);
  view.effects.particles.length = 0;
  view.actors.clear();
  view.shapes.clear();
  view.leaving.length = 0;
  view.cheer = 0;
}

function actorOf(view, blob) {
  if (!view.actors.has(blob.id)) view.actors.set(blob.id, makeActor(blob.id));
  return view.actors.get(blob.id);
}

function groundUnder(world, blob) {
  const c = centreOf(blob);
  return closestSurface(world.level.terrain, c.x, c.y);
}

const findBlob = (world, id) => world.blobs.find((blob) => blob.id === id);

const ANSWERS = {
  bump(view, world, event) {
    joltCamera(view.camera, event.power);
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
    puffDust(view.effects, groundUnder(world, blob), clamp(event.speed / DUST_SPEED.full, 0, 1));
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

// Remember how each blob looks now; forget the faces and shapes of those that are gone.
function keepShapes(view, world) {
  for (const id of view.actors.keys()) {
    if (findBlob(world, id)) continue;
    view.actors.delete(id);
    view.shapes.delete(id);
  }
  for (const blob of world.blobs) {
    view.shapes.set(blob.id, { n: blob.n, size: blob.size, radius: blob.radius, fill: blob.fill, x: blob.x.slice(), y: blob.y.slice() });
  }
}

// A blob that came home shrinks into the top of the flag pole, faster and faster.
function drawIn(leaver, flag, dt) {
  leaver.age += dt;
  const t = Math.min(1, leaver.age / LEAVE_TIME);
  const keep = (1 - t) * (1 - t);
  const { from, blob } = leaver;
  blob.fill = from.fill * Math.max(keep, 0.05);
  for (let i = 0; i <= from.n; i++) {
    blob.x[i] = flag.x + (from.x[i] - flag.x) * keep;
    blob.y[i] = flag.y + FLAG_HEIGHT * 0.7 * (1 - keep) + (from.y[i] - flag.y) * keep;
  }
}

/** Move the view's own motion on by dt seconds of real time. */
export function updateView(view, world, dt) {
  view.time += dt;
  view.cheer = ease(view.cheer, world.finished ? 1 : 0, 0.2, dt);
  followWorld(view.camera, world, dt);
  for (const blob of world.blobs) updateActor(actorOf(view, blob), world, blob, dt);
  keepShapes(view, world);
  for (const leaver of view.leaving) drawIn(leaver, world.level.flag, dt);
  view.leaving = view.leaving.filter((leaver) => leaver.age < LEAVE_TIME);
  updateThingArt(view.props, world.things, dt);
  updateEffects(view.effects, gravityOf(world), dt);
}

function feetOf(blobs) {
  return blobs.map((blob) => {
    const c = centreOf(blob);
    return { x: c.x, y: c.y - 0.9 * blob.radius, reach: blob.radius };
  });
}

/** Draw the whole frame. */
export function drawView(ctx, view, world) {
  const { camera, scenery, time } = view;
  // Big ones behind, so a single is never hidden by a grown blob.
  const blobs = [...world.blobs].sort((a, b) => b.size - a.size);
  drawSky(ctx, camera);
  drawBackdrop(ctx, scenery, camera, time);
  ctx.save();
  enterWorld(ctx, camera);
  drawFlag(ctx, scenery, time, view.cheer);
  drawGround(ctx, scenery, camera, time, feetOf(blobs));
  drawThings(ctx, world.things, view.props, time);
  drawBerries(ctx, world.berries, time);
  ctx.restore();
  for (const blob of blobs) drawBlob(ctx, camera, world.level.terrain, blob, actorOf(view, blob).face, time);
  for (const leaver of view.leaving) drawBlob(ctx, camera, world.level.terrain, leaver.blob, CHEER_FACE, time);
  ctx.save();
  enterWorld(ctx, camera);
  drawEffects(ctx, view.effects);
  ctx.restore();
  view.pointed = blobs.filter((blob) => drawPointer(ctx, camera, blob)).length;
}
