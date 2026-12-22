// A drum: ground that bounces. { kind: 'bouncer', x, y, width, height, bounce }
//
// The box is the give of the drum's skin, over ground that stays hard.
// The skin pushes back on every point of a blob that is in it, harder the
// deeper the point is, and the push lifts the whole blob: it sinks into
// the skin and is sent back. On its way up the push is `bounce` times as
// hard, so a blob leaves faster than it came; one that only rolls onto the
// drum is held up, slowed by the skin and not thrown.

import { blobCentre, shove } from '../blob.js';
import { STEP_SECONDS } from '../constants.js';
import { inBox } from '../terrain.js';

const SPRING = 60 * STEP_SECONDS; // m/s more in a step for each metre of each point under the skin
const RISING = 1; // m/s: a blob coming up faster than this is on its way out
const CALM = 3 * STEP_SECONDS; // the share of its speed a slow blob loses to the skin in a step

/** How far the points of a blob are under the skin, added up. */
function sunk(drum, blob) {
  const skin = drum.y + drum.height;
  let depth = 0;
  for (const point of blob.points) depth += inBox(drum, point.x, point.y) ? skin - point.y : 0;
  return depth;
}

export const bouncer = {
  place: (spec) => ({ ...spec }),
  act(drum, world) {
    for (const blob of world.blobs) {
      const depth = sunk(drum, blob);
      if (depth === 0) continue;
      const speed = blobCentre(blob);
      const push = SPRING * depth;
      if (speed.vy > RISING) shove(blob, 0, push * drum.bounce);
      else shove(blob, -CALM * speed.vx, push - CALM * speed.vy);
      blob.grounded = true;
    }
  },
};
