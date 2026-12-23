// Blobs that came home: the rules take them out of the world at once, the picture
// keeps the shape each had and draws it in to the top of the flag pole.

import { FLAG_HEIGHT } from '../rules/constants.js';
import { findBlob } from './view.js';

/** A blob that has come home is drawn in to the flag for this long, seconds. */
const LEAVE_TIME = 0.45;

// Remember how each blob looks now; forget the faces and shapes of those that are gone.
export function keepShapes(view, world) {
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

/** Draw every blob that is leaving a little further in; those that are in are forgotten. */
export function updateLeaving(view, flag, dt) {
  for (const leaver of view.leaving) drawIn(leaver, flag, dt);
  view.leaving = view.leaving.filter((leaver) => leaver.age < LEAVE_TIME);
}
