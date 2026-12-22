// The blob: a ring of point masses joined by springs and inflated by the pressure
// of the body inside, around a heavy core that hangs in the middle on soft spokes.
// The ground acts on the ring's points one by one, which is what flattens the blob
// against whatever it touches.

import { BLOB_DIAMETER } from './constants.js';
import { contactAt } from './terrain.js';

/** Material of the blob. Tuned by feel; the brief's numbers live in constants.js. */
export const BLOB = {
  /** Points in the ring. */
  points: 24,
  /** Mass per area, kg/m²: a blob of radius 0.5 m weighs 1 kg. */
  density: 1 / (Math.PI * 0.25),
  /** Share of the mass carried by the core; the skin carries the rest. */
  coreShare: 0.6,
  /** Pressure of the body at its rest area, N/m. Lower is softer. */
  pressure: 14,
  /** How steeply the pressure climbs as the body is squeezed, N/m: it keeps the blob's volume. */
  bulk: 150,
  /** Stiffness of the skin springs between neighbours, N/m. */
  skinStiffness: 600,
  /** Damping along the skin springs, N·s/m. */
  skinDamping: 0.6,
  /** Stiffness of each spoke from the core to the skin, N/m. */
  spokeStiffness: 7,
  /** Damping along each spoke, N·s/m. */
  spokeDamping: 0.5,
  /** How fast the skin's wobble dies away, 1/s. Rolling and flying are not slowed. */
  viscosity: 6,
  /** Coulomb friction between skin and ground. */
  friction: 0.9,
  /** Air drag, 1/s. */
  airDrag: 0.3,
  /** Rolling resistance while touching the ground, m/s². */
  rollResistance: 0.8,
  /** Smaller steps taken inside one step of the world, to keep the springs calm. */
  substeps: 2,
  /** How fast a blob that was just born, fed or joined fills out to its full size, 1/s. */
  fillRate: 1.6,
};

/**
 * Points 0 to n-1 are the ring, counter-clockwise; point n is the core.
 * @typedef {object} Blob
 * @property {number} size  how many singles are in it
 * @property {number} n  points in the ring
 * @property {Float64Array} x
 * @property {Float64Array} y
 * @property {Float64Array} vx
 * @property {Float64Array} vy
 * @property {Float64Array} mass
 * @property {Float64Array} fx  forces of the step in progress
 * @property {Float64Array} fy
 * @property {number} radius  radius at rest and full size
 * @property {number} fill  share of that radius it has filled out to so far, up to 1
 * @property {number} stiff  how much stiffer than a single its springs and pressure are
 * @property {number} contacts  points touching the ground after the last step
 * @property {number} nx  mean normal of the ground under those points (0, 0 in the air)
 * @property {number} ny
 */

/** Radius at rest of a blob of that size: n times the body, so √n times as wide. */
export function radiusOf(size) {
  return (BLOB_DIAMETER / 2) * Math.sqrt(size);
}

/**
 * Make the blob the body of `size` singles. A bigger blob is a scaled copy of a single:
 * its mass grows with its area, its springs and pressure with its width, so it sags and
 * wobbles in the same proportions. The ring stays where it is and fills out from there.
 * @param {Blob} blob
 * @param {number} fill  share of the new radius the ring has now
 */
export function resize(blob, size, fill) {
  const { n } = blob;
  blob.size = size;
  blob.radius = radiusOf(size);
  blob.fill = fill;
  blob.stiff = Math.sqrt(size);
  const total = BLOB.density * Math.PI * blob.radius * blob.radius;
  blob.mass.fill((total * (1 - BLOB.coreShare)) / n);
  blob.mass[n] = total * BLOB.coreShare;
}

/**
 * A round blob of `size` singles centred on (cx, cy), at rest.
 * @param {number} fill  below 1 it starts small and fills out to its full size
 * @returns {Blob}
 */
export function makeBlob(cx, cy, size = 1, fill = 1) {
  const n = BLOB.points;
  const blob = {
    n,
    x: new Float64Array(n + 1).fill(cx),
    y: new Float64Array(n + 1).fill(cy),
    vx: new Float64Array(n + 1),
    vy: new Float64Array(n + 1),
    mass: new Float64Array(n + 1),
    fx: new Float64Array(n + 1),
    fy: new Float64Array(n + 1),
    contacts: 0,
    nx: 0,
    ny: 0,
  };
  resize(blob, size, fill);
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    blob.x[i] += blob.radius * fill * Math.cos(a);
    blob.y[i] += blob.radius * fill * Math.sin(a);
  }
  return blob;
}

/** Radius the blob is at rest right now: less than its full radius while it fills out. */
export function restRadiusOf(blob) {
  return blob.radius * blob.fill;
}

/** Area the ring encloses when round and at rest right now. */
export function restAreaOf(blob) {
  const r = restRadiusOf(blob);
  return 0.5 * blob.n * r * r * Math.sin((2 * Math.PI) / blob.n);
}

function ringMean(blob, values) {
  let sum = 0;
  for (let i = 0; i < blob.n; i++) sum += values[i];
  return sum / blob.n;
}

function weightedMean(blob, values) {
  let sum = 0;
  let total = 0;
  for (let i = 0; i <= blob.n; i++) {
    sum += values[i] * blob.mass[i];
    total += blob.mass[i];
  }
  return sum / total;
}

/** Centre of the ring: where the blob is. */
export function centreOf(blob) {
  return { x: ringMean(blob, blob.x), y: ringMean(blob, blob.y) };
}

/** Where the heavy core hangs inside the ring. */
export function coreOf(blob) {
  return { x: blob.x[blob.n], y: blob.y[blob.n] };
}

/** Velocity of the blob as a whole (of its centre of mass). */
export function velocityOf(blob) {
  return { x: weightedMean(blob, blob.vx), y: weightedMean(blob, blob.vy) };
}

/** Area enclosed by the ring (shoelace formula). */
export function areaOf(blob) {
  const { n, x, y } = blob;
  let twice = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    twice += x[i] * y[j] - x[j] * y[i];
  }
  return twice / 2;
}

/** True when the ground is touching the blob. */
export function isGrounded(blob) {
  return blob.contacts > 0;
}

/** Add the same velocity to every point: how the bump throws the blob. */
export function kick(blob, vx, vy) {
  for (let i = 0; i <= blob.n; i++) {
    blob.vx[i] += vx;
    blob.vy[i] += vy;
  }
}

// A damped spring between points i and j, pulling them toward `rest` apart.
function addSpring(blob, i, j, rest, stiffness, damping) {
  const { x, y, vx, vy, fx, fy } = blob;
  const dx = x[j] - x[i];
  const dy = y[j] - y[i];
  const len = Math.hypot(dx, dy) || 1e-9;
  const opening = ((vx[j] - vx[i]) * dx + (vy[j] - vy[i]) * dy) / len;
  const pull = (stiffness * (len - rest) + damping * opening) / len;
  fx[i] += pull * dx;
  fy[i] += pull * dy;
  fx[j] -= pull * dx;
  fy[j] -= pull * dy;
}

function addSprings(blob) {
  const { n, stiff } = blob;
  const r = restRadiusOf(blob);
  // The skin is stretched: its tension balances the pressure when the ring is round.
  const edge = r * (2 * Math.sin(Math.PI / n) - (BLOB.pressure * Math.cos(Math.PI / n)) / BLOB.skinStiffness);
  const damp = stiff * Math.sqrt(stiff);
  for (let i = 0; i < n; i++) {
    addSpring(blob, i, (i + 1) % n, edge, BLOB.skinStiffness * stiff, BLOB.skinDamping * damp);
    addSpring(blob, i, n, r, BLOB.spokeStiffness * stiff, BLOB.spokeDamping * damp);
  }
}

// The body inside pushes every edge outward, and much harder once the blob is squeezed.
function addPressure(blob) {
  const { n, x, y, fx, fy } = blob;
  const restArea = restAreaOf(blob);
  const squeeze = restArea / Math.max(areaOf(blob), 0.05 * restArea) - 1;
  const pressure = blob.stiff * Math.max(0, BLOB.pressure + BLOB.bulk * squeeze);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // Force on an edge = pressure × length along its outward normal = pressure × (dy, -dx).
    const px = 0.5 * pressure * (y[j] - y[i]);
    const py = -0.5 * pressure * (x[j] - x[i]);
    fx[i] += px;
    fy[i] += py;
    fx[j] += px;
    fy[j] += py;
  }
}

// How fast the ring turns about its centre, rad/s (counter-clockwise positive).
function spinOf(blob, c, v) {
  let moment = 0;
  let inertia = 0;
  for (let i = 0; i < blob.n; i++) {
    const rx = blob.x[i] - c.x;
    const ry = blob.y[i] - c.y;
    moment += rx * (blob.vy[i] - v.y) - ry * (blob.vx[i] - v.x);
    inertia += rx * rx + ry * ry;
  }
  return moment / inertia;
}

// Viscosity of the jelly: slows the skin's motion relative to plain travelling and turning.
function addViscosity(blob) {
  const c = centreOf(blob);
  const v = { x: ringMean(blob, blob.vx), y: ringMean(blob, blob.vy) };
  const spin = spinOf(blob, c, v);
  for (let i = 0; i < blob.n; i++) {
    const rigidVx = v.x - spin * (blob.y[i] - c.y);
    const rigidVy = v.y + spin * (blob.x[i] - c.x);
    blob.fx[i] += BLOB.viscosity * blob.mass[i] * (rigidVx - blob.vx[i]);
    blob.fy[i] += BLOB.viscosity * blob.mass[i] * (rigidVy - blob.vy[i]);
  }
}

// Rolling resistance: along the ground a blob loses speed at a steady rate, and one
// that is pulled more weakly than that does not start to move at all. So it comes to rest.
function applyRollResistance(blob, dt) {
  const v = velocityOf(blob);
  const tx = blob.ny;
  const ty = -blob.nx;
  const along = v.x * tx + v.y * ty;
  const loss = Math.sign(along) * Math.min(Math.abs(along), BLOB.rollResistance * dt);
  kick(blob, -loss * tx, -loss * ty);
}

function accelerate(blob, gx, gy, dt) {
  const { vx, vy, fx, fy, mass } = blob;
  const keep = 1 - BLOB.airDrag * dt;
  for (let i = 0; i <= blob.n; i++) {
    vx[i] = (vx[i] + (fx[i] / mass[i] + gx) * dt) * keep;
    vy[i] = (vy[i] + (fy[i] / mass[i] + gy) * dt) * keep;
  }
}

function move(blob, dt) {
  for (let i = 0; i <= blob.n; i++) {
    blob.x[i] += blob.vx[i] * dt;
    blob.y[i] += blob.vy[i] * dt;
  }
}

// One point against the ground: back to the surface, no speed into it, friction along it.
function collidePoint(blob, i, contact) {
  const { nx, ny } = contact;
  blob.x[i] = contact.x;
  blob.y[i] = contact.y;
  const into = -(blob.vx[i] * nx + blob.vy[i] * ny);
  if (into <= 0) return;
  const tx = blob.vx[i] + into * nx;
  const ty = blob.vy[i] + into * ny;
  const slide = Math.hypot(tx, ty);
  const keep = slide > 0 ? Math.max(0, 1 - (BLOB.friction * into) / slide) : 0;
  blob.vx[i] = tx * keep;
  blob.vy[i] = ty * keep;
}

function collide(blob, terrain) {
  let contacts = 0;
  let nx = 0;
  let ny = 0;
  for (let i = 0; i < blob.n; i++) {
    const contact = contactAt(terrain, blob.x[i], blob.y[i]);
    if (!contact) continue;
    contacts++;
    nx += contact.nx;
    ny += contact.ny;
    collidePoint(blob, i, contact);
  }
  const len = Math.hypot(nx, ny) || 1;
  blob.contacts = contacts;
  blob.nx = nx / len;
  blob.ny = ny / len;
}

/**
 * A part of a step: the blob's own forces, gravity (gx, gy), then the ground.
 * @param {Blob} blob
 * @param {import('./terrain.js').Terrain} terrain
 */
export function substepBlob(blob, terrain, gx, gy, dt) {
  blob.fill = Math.min(1, blob.fill + BLOB.fillRate * dt);
  blob.fx.fill(0);
  blob.fy.fill(0);
  addSprings(blob);
  addPressure(blob);
  addViscosity(blob);
  accelerate(blob, gx, gy, dt);
  if (isGrounded(blob)) applyRollResistance(blob, dt);
  move(blob, dt);
  collide(blob, terrain);
}

/**
 * Advance one blob by dt seconds under gravity (gx, gy), against the terrain.
 * @param {Blob} blob
 * @param {import('./terrain.js').Terrain} terrain
 */
export function stepBlob(blob, terrain, gx, gy, dt) {
  for (let i = 0; i < BLOB.substeps; i++) substepBlob(blob, terrain, gx, gy, dt / BLOB.substeps);
}
