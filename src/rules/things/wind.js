// Wind: a stretch of air that blows one way. It presses on every blob in it as hard
// as on any other, so what it does follows from the blob's weight: a single is light
// and is carried off, a grown blob is heavy and hardly stirs. A blob that is only
// partly in the wind feels only that part of it.
//   { kind: 'wind', x: 30, above: 0, width: 4, height: 7, blow: [0, 18] }
// x is the middle of the stretch, `above` its foot over the ground there (or `y`, where
// there is no ground under it), and `blow` what it does to a single that stands
// wholly in it, m/s².

import { DT } from '../constants.js';
import { kick, velocityOf } from '../softbody.js';
import { footOf } from '../terrain.js';

/** How fast the air itself moves, m/s. */
export const WIND_SPEED = 8;

// The share of the blob's skin that is in the wind.
function shareIn(thing, blob) {
  let inside = 0;
  for (let i = 0; i < blob.n; i++) {
    if (Math.abs(blob.x[i] - thing.x) <= thing.width / 2 && blob.y[i] >= thing.y && blob.y[i] <= thing.y + thing.height) inside++;
  }
  return inside / blob.n;
}

export const wind = {
  place(spec, world) {
    const [ax, ay] = spec.blow;
    const strength = Math.hypot(ax, ay);
    return {
      kind: 'wind',
      x: spec.x,
      y: footOf(world.level.terrain, spec),
      width: spec.width,
      height: spec.height,
      /** Which way it blows, a unit vector, and how hard, m/s² on a single. */
      dx: ax / strength,
      dy: ay / strength,
      strength,
    };
  },

  /** Before the blobs move: the wind's push on each blob, over the blob's mass. */
  before(thing, world) {
    for (const blob of world.blobs) {
      const share = shareIn(thing, blob);
      if (share === 0) continue;
      const v = velocityOf(blob);
      // It presses on what is slower than itself: a blob that goes with it at its own speed feels nothing.
      const slower = Math.max(0, 1 - (v.x * thing.dx + v.y * thing.dy) / WIND_SPEED);
      // The same force on every blob: twice the body, half the push.
      const push = ((thing.strength * share * slower) / blob.size) * DT;
      kick(blob, thing.dx * push, thing.dy * push);
    }
  },
};
