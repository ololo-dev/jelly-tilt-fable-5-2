// Several blobs in one world: they push each other apart, a blob bursts
// into singles, and blobs that touch can join into one.

import { beginStep, blobCentre, createBlob, isInside, nearestOnOutline, shove, substep } from './blob.js';
import { BLOB_DIAMETER } from './constants.js';

const SUBSTEPS = 4; // spring steps inside one world step
const BURST_SCALE = 0.7; // singles start this small inside the blob that burst, and swell
const NEST_REACH = 3; // rings of the honeycomb the singles of a burst are laid on

/** Spots of a honeycomb one unit apart, nearest the middle first. */
function honeycomb() {
  const spots = [];
  for (let q = -NEST_REACH; q <= NEST_REACH; q++) {
    for (let r = -NEST_REACH; r <= NEST_REACH; r++) spots.push({ x: q + r / 2, y: (r * Math.sqrt(3)) / 2 });
  }
  const far = (spot) => spot.x * spot.x + spot.y * spot.y;
  return spots.sort((a, b) => far(a) - far(b) || a.y - b.y || a.x - b.x);
}

const NEST = honeycomb();

/** The singles a blob bursts into: packed where it was, moving as it moved. */
export function burst(blob) {
  if (blob.size === 1) return [blob];
  const centre = blobCentre(blob);
  const spots = NEST.slice(0, blob.size);
  const gap = BLOB_DIAMETER * BURST_SCALE * 1.04;
  const middle = { x: 0, y: 0 };
  for (const spot of spots) {
    middle.x += spot.x / spots.length;
    middle.y += spot.y / spots.length;
  }
  return spots.map((spot) => {
    const single = createBlob(centre.x + (spot.x - middle.x) * gap, centre.y + (spot.y - middle.y) * gap, 1, BURST_SCALE);
    shove(single, centre.vx, centre.vy);
    return single;
  });
}

/** One blob takes another in: the sizes add up and the momentum is kept. */
export function join(blob, other) {
  const [mine, theirs] = [blobCentre(blob), blobCentre(other)];
  const share = other.size / (blob.size + other.size);
  shove(blob, (theirs.vx - mine.vx) * share, (theirs.vy - mine.vy) * share);
  blob.size += other.size;
}

/** How far from its centre a blob can reach, squashed or not. */
function reach(blob) {
  return BLOB_DIAMETER * blob.scale;
}

function near(a, b) {
  const [ca, cb] = [blobCentre(a), blobCentre(b)];
  const far = reach(a) + reach(b);
  return (ca.x - cb.x) * (ca.x - cb.x) + (ca.y - cb.y) * (ca.y - cb.y) < far * far;
}

function move(point, nudge, share) {
  point.x += nudge.dx * share;
  point.y += nudge.dy * share;
  point.vx += nudge.dvx * share;
  point.vy += nudge.dvy * share;
}

/**
 * A point of one blob found inside another goes back to the other's
 * outline; the edge it met gives way by the weight of the two blobs, and
 * neither keeps any speed into the other.
 */
function part(point, edge, give) {
  if (edge.distance < 1e-9) return;
  const [dx, dy] = [edge.x - point.x, edge.y - point.y];
  const [nx, ny] = [dx / edge.distance, dy / edge.distance];
  const edgeVx = edge.a.vx + (edge.b.vx - edge.a.vx) * edge.along;
  const edgeVy = edge.a.vy + (edge.b.vy - edge.a.vy) * edge.along;
  const kick = Math.max(0, (edgeVx - point.vx) * nx + (edgeVy - point.vy) * ny);
  const nudge = { dx, dy, dvx: kick * nx, dvy: kick * ny };
  move(point, nudge, 1 - give);
  move(edge.a, nudge, -give * (1 - edge.along));
  move(edge.b, nudge, -give * edge.along);
}

/** Push the points of `blob` out of `other`. Returns whether they touched. */
function pushOut(blob, other) {
  const give = blob.size / (blob.size + other.size); // how much of the way the other's edge goes
  let touched = false;
  for (const point of blob.points) {
    if (!isInside(other, point.x, point.y)) continue;
    part(point, nearestOnOutline(other, point.x, point.y), give);
    touched = true;
  }
  return touched;
}

/** Push every pair of overlapping blobs apart; returns the pairs that touched. */
function pushApart(blobs) {
  const pairs = [];
  for (let i = 0; i < blobs.length; i++) {
    for (let j = i + 1; j < blobs.length; j++) {
      if (!near(blobs[i], blobs[j])) continue;
      const touched = [pushOut(blobs[i], blobs[j]), pushOut(blobs[j], blobs[i])];
      if (touched.includes(true)) pairs.push([blobs[i], blobs[j]]);
    }
  }
  return pairs;
}

/**
 * Move all the blobs through one world step. Returns the pairs of blobs
 * that touched each other during it.
 */
export function stepCrowd(blobs, terrain, gravity, seconds) {
  const touching = new Map();
  blobs.forEach(beginStep);
  for (let i = 0; i < SUBSTEPS; i++) {
    for (const blob of blobs) substep(blob, terrain, gravity, seconds / SUBSTEPS);
    for (const pair of pushApart(blobs)) touching.set(`${blobs.indexOf(pair[0])}:${blobs.indexOf(pair[1])}`, pair);
  }
  return [...touching.values()];
}
