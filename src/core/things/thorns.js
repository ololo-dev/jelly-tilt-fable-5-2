// Thorns: a patch that costs a single. { kind: 'thorns', x, y, width, height }
//
// A blob that comes down on the patch, or rolls into it, loses one single
// and is thrown up off it, away from the middle of the patch. A single has
// nothing to lose but itself. A blob on its way up is not stung again
// until it falls back.

import { blobCentre, shove } from '../blob.js';
import { inBox } from '../terrain.js';

const KICK = 6; // m/s up off the thorns
const ASIDE = 4; // m/s away from the middle of the patch
const LEAVING = KICK / 2; // a point rising this fast is on its way out

function pricks(patch, blob) {
  return blob.points.some((point) => point.vy < LEAVING && inBox(patch, point.x, point.y));
}

function sting(patch, blob) {
  const centre = blobCentre(blob);
  const aside = centre.x < patch.x + patch.width / 2 ? -ASIDE : ASIDE;
  shove(blob, aside - centre.vx, KICK - centre.vy);
  blob.size -= 1;
}

export const thorns = {
  place: (spec) => ({ ...spec }),
  act(patch, world) {
    const stung = world.blobs.filter((blob) => pricks(patch, blob));
    stung.forEach((blob) => sting(patch, blob));
    world.lost += stung.length;
    world.blobs = world.blobs.filter((blob) => blob.size > 0);
  },
};
