// Thorns: a patch of bramble. A blob whose skin touches it loses one single and is
// thrown back the way it came; a single that touches it is gone. For a moment after
// a sting a blob cannot be stung again, so it gets away.
//   { kind: 'thorns', x: 20, width: 2, above: 0, height: 0.45, hang: false }
// x is the middle of the patch; `above` lifts it off the ground at x (or `y` gives its
// foot outright); with `hang` its points look down, as under a roof.

import { STEP_HZ } from '../constants.js';
import { centreOf, kick, radiusOf, resize, restRadiusOf, velocityOf } from '../softbody.js';
import { footOf } from '../terrain.js';

/** How fast a stung blob is thrown off the thorns, m/s. */
const THROW = 4.5;
/** How long after a sting a blob cannot be stung again, seconds. */
export const STING_REST = 0.9;

function touches(thing, blob) {
  for (let i = 0; i < blob.n; i++) {
    if (Math.abs(blob.x[i] - thing.x) <= thing.width / 2 && blob.y[i] >= thing.y && blob.y[i] <= thing.y + thing.height) return true;
  }
  return false;
}

// Away from the thorns, and never down into the ground they grow on.
function throwOff(thing, blob) {
  const c = centreOf(blob);
  const v = velocityOf(blob);
  const dx = c.x - thing.x;
  const dy = c.y - (thing.y + thing.height / 2);
  const side = Math.sign(dx || -v.x || 1);
  const up = thing.hangs ? -0.3 : 0.75;
  const away = Math.abs(dx) > Math.abs(dy) * 0.4 ? side * 0.66 : side * 0.3;
  kick(blob, away * THROW - v.x, up * THROW - v.y);
}

function sting(thing, world, blob) {
  const c = centreOf(blob);
  blob.stungUntil = world.steps + STING_REST * STEP_HZ;
  world.stung++;
  world.events.push({ type: 'sting', blob: blob.id, x: c.x, y: c.y, size: blob.size - 1 });
  if (blob.size === 1) {
    world.blobs.splice(world.blobs.indexOf(blob), 1);
    return;
  }
  resize(blob, blob.size - 1, Math.min(1, restRadiusOf(blob) / radiusOf(blob.size - 1)));
  throwOff(thing, blob);
}

export const thorns = {
  place(spec, world) {
    return {
      kind: 'thorns',
      x: spec.x,
      y: footOf(world.level.terrain, spec),
      width: spec.width,
      height: spec.height ?? 0.45,
      /** Thorns that hang from a roof: their points look down. */
      hangs: spec.hang === true,
    };
  },

  /** After the blobs have moved: sting the ones that touch. */
  after(thing, world) {
    for (const blob of [...world.blobs]) {
      if ((blob.stungUntil ?? 0) > world.steps || !touches(thing, blob)) continue;
      sting(thing, world, blob);
    }
  },
};
