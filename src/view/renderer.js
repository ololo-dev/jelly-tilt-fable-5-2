// One frame of the game: the layers, back to front, and the view's own motion from
// one frame to the next. The view (view.js) keeps its own state (camera, faces,
// particles) and reads the world without ever changing it.

import { centreOf } from '../rules/softbody.js';
import { gravityOf } from '../rules/world.js';
import { CHEER_FACE, updateActor } from './actor.js';
import { drawBackdrop, drawSky } from './backdrop.js';
import { drawBerries } from './berryArt.js';
import { drawBlob, drawPointer } from './blobArt.js';
import { enterWorld, followWorld, visibleSpan } from './camera.js';
import { drawCreatures } from './creatureArt.js';
import { updateCreatures } from './creatures.js';
import { drawEffects, updateEffects } from './effects.js';
import { drawFlag } from './flagArt.js';
import { drawGround } from './ground.js';
import { ease } from './ink.js';
import { keepShapes, updateLeaving } from './leaving.js';
import { drawPlants } from './plantArt.js';
import { updatePlants } from './plants.js';
import { drawPull } from './pullArt.js';
import { drawThings, updateThingArt } from './thingArt.js';
import { actorOf } from './view.js';

/** Move the view's own motion on by dt seconds of real time. */
export function updateView(view, world, dt) {
  // With less motion the sway of everything that only sways stands still.
  if (!view.calm) view.time += dt;
  view.cheer = ease(view.cheer, world.finished ? 1 : 0, 0.2, dt);
  view.camera.calm = view.calm;
  followWorld(view.camera, world, dt);
  updatePlants(view.plants, visibleSpan(view.camera), { tilt: world.tilt, time: view.time, feet: feetOf(world.blobs) }, dt, view.calm);
  updateCreatures(view.creatures, world, dt, view.calm);
  for (const blob of world.blobs) updateActor(actorOf(view, blob), world, blob, dt);
  keepShapes(view, world);
  updateLeaving(view, world.level.flag, dt);
  updateThingArt(view.props, world.things, dt);
  updateEffects(view.effects, gravityOf(world), dt);
}

function feetOf(blobs) {
  return blobs.map((blob) => {
    const c = centreOf(blob);
    return { x: c.x, y: c.y - 0.9 * blob.radius, reach: blob.radius };
  });
}

/**
 * What lives in the view now, as plain numbers: the plants in sight (where, how far bent)
 * and every creature. For the checks and the captures; the game itself never reads it.
 */
export function livingOf(view) {
  const span = visibleSpan(view.camera);
  return {
    region: view.scenery.region.key,
    calm: view.calm,
    lean: view.camera.tilt,
    plants: view.plants.filter((plant) => plant.x > span.min && plant.x < span.max).map((plant) => ({ kind: plant.kind, x: plant.x, bend: plant.bend, speed: plant.speed })),
    creatures: view.creatures.map(({ kind, home, x, slide, lift, hide, startle, cling, facing, look, air }) => ({ kind, home, x, slide, lift, hide, startle, cling, facing, lookX: look.x, lookY: look.y, airX: air.x, airY: air.y })),
  };
}

/** Draw the whole frame. */
export function drawView(ctx, view, world) {
  const { camera, scenery, time } = view;
  // Big ones behind, so a single is never hidden by a grown blob.
  const blobs = [...world.blobs].sort((a, b) => b.size - a.size);
  const span = visibleSpan(camera);
  drawSky(ctx, camera, scenery);
  drawBackdrop(ctx, scenery, camera, time);
  ctx.save();
  enterWorld(ctx, camera);
  drawPlants(ctx, view.plants, span, scenery.region, false);
  drawGround(ctx, scenery, camera, time);
  drawPlants(ctx, view.plants, span, scenery.region, true);
  drawCreatures(ctx, view.creatures, world.level.terrain, span, scenery.region);
  // What matters to a blob comes after all that only lives here: the flag, the things, the berries.
  drawFlag(ctx, scenery, time, view.cheer);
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
  if (view.calm) drawPull(ctx, camera, world, blobs);
}
