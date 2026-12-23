// What the picture keeps of a level between one frame and the next: the camera,
// the scenery, the plants and creatures that were grown, the effects in the air
// and a face for every blob. Made once for a level, reset when it starts over.

import { makeActor } from './actor.js';
import { makeCamera, resetCamera, resizeCamera } from './camera.js';
import { settleCreatures } from './creatureHomes.js';
import { makeEffects } from './effects.js';
import { growPlants } from './plantBeds.js';
import { buildScenery } from './scenery.js';
import { makeThingArt } from './thingArt.js';

/**
 * @param {import('../rules/levels.js').Level} level
 * @param {boolean} [calm]  true when the player asked for less motion
 */
export function makeView(level, calm = false) {
  const scenery = buildScenery(level);
  return {
    scenery,
    /** What grows on the ground of the level, and who lives there. */
    plants: growPlants(level, scenery.groundRuns),
    creatures: settleCreatures(level, scenery.groundRuns, scenery.region),
    /** Less motion: plants and creatures keep still, nothing shakes, the level is drawn upright. */
    calm,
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

// The face of a blob. One that turns up after the first picture of a run was born of a split.
export function actorOf(view, blob) {
  if (!view.actors.has(blob.id)) view.actors.set(blob.id, makeActor(blob.id, view.actors.size > 0));
  return view.actors.get(blob.id);
}

export const findBlob = (world, id) => world.blobs.find((blob) => blob.id === id);
