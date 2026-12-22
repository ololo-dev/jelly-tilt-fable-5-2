// Wind: a box of moving air. { kind: 'wind', x, y, width, height, push: [x, y] }
//
// Every point of a blob inside the box is pushed. The push is on the skin,
// and a grown blob has less skin for its weight: `push` is the m/s² a
// single gets, and a blob √n times as wide gets that divided by √n. So an
// updraft that lifts a single lets a grown blob sink.

import { STEP_SECONDS } from '../constants.js';
import { inBox } from '../terrain.js';

export const wind = {
  place: (spec) => ({ ...spec }),
  act(air, world) {
    for (const blob of world.blobs) {
      const share = STEP_SECONDS / blob.scale;
      for (const point of blob.points) {
        if (!inBox(air, point.x, point.y)) continue;
        point.vx += air.push[0] * share;
        point.vy += air.push[1] * share;
      }
    }
  },
};
