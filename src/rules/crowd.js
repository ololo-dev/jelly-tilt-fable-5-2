// Several blobs in one level: they push each other apart, one bursts into
// singles, two that touch join into one.

import { BLOB, centreOf, makeBlob, radiusOf, substepBlob, velocityOf } from './softbody.js';
import { contactAt } from './terrain.js';

/** A single is born this share of its full width, and fills out from there. */
const BORN = 0.55;
/** How fast the singles of a burst fly apart, m/s. */
const BURST_SPEED = 1.2;
/** The golden angle: singles are laid out on a sunflower's spiral inside the blob that bursts. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

function boundsOf(blob) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < blob.n; i++) {
    minX = Math.min(minX, blob.x[i]);
    maxX = Math.max(maxX, blob.x[i]);
    minY = Math.min(minY, blob.y[i]);
    maxY = Math.max(maxY, blob.y[i]);
  }
  return { minX, maxX, minY, maxY };
}

function overlap(a, b) {
  return a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;
}

/** True when (x, y) lies inside the blob's ring. */
export function isInside(blob, x, y) {
  let inside = false;
  for (let i = 0, j = blob.n - 1; i < blob.n; j = i++) {
    if (blob.y[i] > y === blob.y[j] > y) continue;
    if (x < blob.x[i] + ((y - blob.y[i]) / (blob.y[j] - blob.y[i])) * (blob.x[j] - blob.x[i])) inside = !inside;
  }
  return inside;
}

/** The point of the blob's skin nearest to (x, y): which edge, how far along it, how far away. */
export function nearestOnSkin(blob, x, y) {
  const best = { edge: 0, t: 0, x: 0, y: 0, distance: Infinity };
  for (let i = 0; i < blob.n; i++) {
    const j = (i + 1) % blob.n;
    const dx = blob.x[j] - blob.x[i];
    const dy = blob.y[j] - blob.y[i];
    const t = Math.min(1, Math.max(0, ((x - blob.x[i]) * dx + (y - blob.y[i]) * dy) / (dx * dx + dy * dy || 1e-12)));
    const distance = Math.hypot(blob.x[i] + t * dx - x, blob.y[i] + t * dy - y);
    if (distance < best.distance) Object.assign(best, { edge: i, t, x: blob.x[i] + t * dx, y: blob.y[i] + t * dy, distance });
  }
  return best;
}

// Point i of blob `a` has sunk into blob `b`: the point and the edge it sank through
// give way to one another, the lighter the more, and what speed they had into one
// another is gone. What the point gains the edge loses.
function pushOut(a, i, b) {
  const hit = nearestOnSkin(b, a.x[i], a.y[i]);
  if (hit.distance < 1e-9) return;
  const j = hit.edge;
  const k = (j + 1) % b.n;
  const nx = (hit.x - a.x[i]) / hit.distance;
  const ny = (hit.y - a.y[i]) / hit.distance;
  const wj = 1 - hit.t;
  const wk = hit.t;
  const give = 1 / (1 / a.size + (wj * wj + wk * wk) / b.size);
  const closing = Math.min(0, (a.vx[i] - wj * b.vx[j] - wk * b.vx[k]) * nx + (a.vy[i] - wj * b.vy[j] - wk * b.vy[k]) * ny);
  nudge(a, i, nx, ny, (give / a.size) * hit.distance, (-give / a.size) * closing);
  nudge(b, j, nx, ny, (-give * wj / b.size) * hit.distance, (give * wj / b.size) * closing);
  nudge(b, k, nx, ny, (-give * wk / b.size) * hit.distance, (give * wk / b.size) * closing);
}

function nudge(blob, i, nx, ny, shift, speed) {
  blob.x[i] += nx * shift;
  blob.y[i] += ny * shift;
  blob.vx[i] += nx * speed;
  blob.vy[i] += ny * speed;
}

// Every point of `a` that is inside `b` is pushed out. @returns true when any was.
function pushPoints(a, b, boundsB) {
  let touched = false;
  for (let i = 0; i < a.n; i++) {
    const x = a.x[i];
    const y = a.y[i];
    if (x < boundsB.minX || x > boundsB.maxX || y < boundsB.minY || y > boundsB.maxY) continue;
    if (!isInside(b, x, y)) continue;
    pushOut(a, i, b);
    touched = true;
  }
  return touched;
}

/**
 * Push apart every two blobs that have sunk into one another.
 * @param {import('./softbody.js').Blob[]} blobs
 * @param {Set<string>} touching  gets "i:j" for every pair that touched, i < j
 */
export function collideBlobs(blobs, touching) {
  const bounds = blobs.map(boundsOf);
  for (let i = 0; i < blobs.length; i++) {
    for (let j = i + 1; j < blobs.length; j++) {
      if (!overlap(bounds[i], bounds[j])) continue;
      const first = pushPoints(blobs[i], blobs[j], bounds[j]);
      const second = pushPoints(blobs[j], blobs[i], bounds[i]);
      if (first || second) touching.add(`${i}:${j}`);
    }
  }
}

/**
 * Advance all the blobs by dt seconds under gravity (gx, gy): each against the ground,
 * then against one another.
 * @returns {[number, number][]} the pairs of blobs that touched, by their places in the list
 */
export function stepBlobs(blobs, terrain, gx, gy, dt) {
  const touching = new Set();
  const h = dt / BLOB.substeps;
  for (let s = 0; s < BLOB.substeps; s++) {
    for (const blob of blobs) substepBlob(blob, terrain, gx, gy, h);
    if (blobs.length > 1) collideBlobs(blobs, touching);
  }
  return [...touching].map((pair) => pair.split(':').map(Number));
}

// A place for a single's centre near (x, y) that is not inside the ground.
function clearOfGround(terrain, x, y, room) {
  const contact = contactAt(terrain, x, y);
  return contact ? { x: contact.x + contact.nx * room, y: contact.y + contact.ny * room } : { x, y };
}

/**
 * The blob bursts: as many singles as its size, laid out inside it as it is now
 * (a flattened blob bursts into a flat row), small at first. They fill out and
 * push one another apart.
 * @returns {import('./softbody.js').Blob[]}
 */
export function burst(blob, terrain) {
  const c = centreOf(blob);
  const v = velocityOf(blob);
  const bounds = boundsOf(blob);
  const wide = (bounds.maxX - bounds.minX) / 2;
  const tall = (bounds.maxY - bounds.minY) / 2;
  const singles = [];
  for (let k = 0; k < blob.size; k++) {
    const reach = 0.82 * Math.sqrt((k + 0.5) / blob.size);
    const angle = Math.PI / 2 + k * GOLDEN_ANGLE;
    const x = c.x + reach * wide * Math.cos(angle);
    const y = c.y + reach * tall * Math.sin(angle);
    const spot = clearOfGround(terrain, x, y, BORN * radiusOf(1));
    const single = makeBlob(spot.x, spot.y, 1, BORN);
    single.vx.fill(v.x + BURST_SPEED * Math.cos(angle));
    single.vy.fill(v.y + BURST_SPEED * Math.sin(angle));
    singles.push(single);
  }
  return singles;
}

// How far from (cx, cy) the skin of the blob is along a direction, or 0 when the ray misses it.
function reachAlong(blob, cx, cy, dx, dy) {
  let far = 0;
  for (let i = 0; i < blob.n; i++) {
    const j = (i + 1) % blob.n;
    const ex = blob.x[j] - blob.x[i];
    const ey = blob.y[j] - blob.y[i];
    const cross = dx * ey - dy * ex;
    if (Math.abs(cross) < 1e-12) continue;
    const along = ((blob.x[i] - cx) * ey - (blob.y[i] - cy) * ex) / cross;
    const onEdge = ((blob.x[i] - cx) * dy - (blob.y[i] - cy) * dx) / cross;
    if (onEdge >= 0 && onEdge <= 1) far = Math.max(far, along);
  }
  return far;
}

/**
 * Two blobs become one whose size is the sum. Its skin starts as the outline of the two
 * together, seen from their common centre, and pulls itself round from there.
 * @returns {import('./softbody.js').Blob}
 */
export function join(a, b) {
  const size = a.size + b.size;
  const ca = centreOf(a);
  const cb = centreOf(b);
  const va = velocityOf(a);
  const vb = velocityOf(b);
  const cx = (ca.x * a.size + cb.x * b.size) / size;
  const cy = (ca.y * a.size + cb.y * b.size) / size;
  const joined = makeBlob(cx, cy, size);
  for (let i = 0; i < joined.n; i++) {
    const angle = (2 * Math.PI * i) / joined.n;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const reach = Math.max(reachAlong(a, cx, cy, dx, dy), reachAlong(b, cx, cy, dx, dy), 0.2 * joined.radius);
    joined.x[i] = cx + reach * dx;
    joined.y[i] = cy + reach * dy;
  }
  joined.vx.fill((va.x * a.size + vb.x * b.size) / size);
  joined.vy.fill((va.y * a.size + vb.y * b.size) / size);
  return joined;
}
