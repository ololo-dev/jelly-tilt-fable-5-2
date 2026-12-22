// The soft body: a ring of point masses held together by springs and by the
// pressure of the area inside. The ground acts on each point on its own.
//
// A blob of size n has n times the body of a single and is √n times as wide.
// Everything about it scales so that it stays as soft for its size: springs
// and pressure with the width, mass with the area.

import { BLOB_DIAMETER, STEP_SECONDS } from './constants.js';
import { smallTurn } from './lean.js';
import { surfaceAt } from './terrain.js';

export const RING_POINTS = 20;

const POINT_SHARE = 1 / RING_POINTS; // each point carries this much of the blob's mass; a single weighs 1 kg
const EDGE = { reach: 1, stiffness: 800, damping: 2 }; // neighbour to neighbour
const BRACE = { reach: 2, stiffness: 100, damping: 1 }; // across one neighbour
const STRUT = { reach: 6, stiffness: 8, damping: 1 }; // across the body
const TAUT = 0.97; // springs are this much shorter than the round shape: the skin is stretched
const PRESSURE = 120; // N/m more on the skin for each area lost, as a share of what is left
const FRICTION = 0.8;
const AIR_DRAG = 0.12; // 1/s
const GROUND_DRAG = 0.5; // 1/s for each single's width a blob is wider than a single
const GROUND_FACING = 0.5; // a surface whose normal points at least this much up is ground
const GROWTH = 1.6 * STEP_SECONDS; // how fast a blob swells to a new size, in widths of a single per step

function distance(a, b) {
  return Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
}

/** Call `visit(a, b)` for each edge of a ring, going round anticlockwise. */
function eachEdge(points, visit) {
  points.forEach((point, i) => visit(point, points[(i + 1) % points.length]));
}

function areaOf(points) {
  let twice = 0;
  eachEdge(points, (a, b) => {
    twice += a.x * b.y - b.x * a.y;
  });
  return twice / 2;
}

/** Where the points of a round single sit around its centre. */
function singleRing() {
  const turn = smallTurn((2 * Math.PI) / RING_POINTS);
  const ring = [];
  let x = 0;
  let y = -BLOB_DIAMETER / 2;
  for (let i = 0; i < RING_POINTS; i++) {
    ring.push({ x, y });
    [x, y] = [x * turn.cos - y * turn.sin, x * turn.sin + y * turn.cos];
  }
  return ring;
}

function springsFor(ring, kind) {
  return ring.map((point, i) => {
    const b = (i + kind.reach) % ring.length;
    const length = distance(point, ring[b]);
    return { a: i, b, length, rest: TAUT * length, stiffness: kind.stiffness, damping: kind.damping };
  });
}

/**
 * The pressure that holds the stretched skin on its round shape. Growing
 * the ring a little costs the springs as much as it pays the pressure:
 * pressure x 2 x area = the sum of tension x length.
 */
function pressureToHold(springs, area) {
  let work = 0;
  for (const spring of springs) work += spring.stiffness * (spring.length - spring.rest) * spring.length;
  return work / (2 * area);
}

const RING = singleRing();
const AREA = areaOf(RING);

/** The springs of every blob: `a` and `b` index its points, `rest` is for a single. */
export const SPRINGS = [EDGE, BRACE, STRUT].flatMap((kind) => springsFor(RING, kind));

const HOLD = pressureToHold(SPRINGS, AREA);

/**
 * A round blob at rest, centred on (cx, cy). `scale` is how wide it is now,
 * in singles; it swells or shrinks towards √size as the blob is stepped.
 */
export function createBlob(cx, cy, size = 1, scale = Math.sqrt(size)) {
  const points = RING.map((spot) => ({ x: cx + spot.x * scale, y: cy + spot.y * scale, vx: 0, vy: 0, fx: 0, fy: 0 }));
  return { size, scale, points, grounded: false };
}

/** The area inside the ring. */
export function blobArea(blob) {
  return areaOf(blob.points);
}

/** The area the blob has when nothing presses on it. */
export function restArea(blob) {
  return AREA * blob.scale * blob.scale;
}

/** Where the blob is and how it moves: the mean of its points. */
export function blobCentre(blob) {
  const sum = { x: 0, y: 0, vx: 0, vy: 0 };
  for (const point of blob.points) {
    for (const key in sum) sum[key] += point[key] / blob.points.length;
  }
  return sum;
}

/** Whether a spot is inside the blob's outline. */
export function isInside(blob, x, y) {
  let inside = false;
  eachEdge(blob.points, (a, b) => {
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y)) inside = !inside;
  });
  return inside;
}

/** The edge of the outline nearest to a spot: its two points, how far along, where, how far away. */
export function nearestOnOutline(blob, x, y) {
  let best = { distance: Infinity };
  eachEdge(blob.points, (a, b) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const along = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    const spot = { x: a.x + along * dx, y: a.y + along * dy };
    const away = distance(spot, { x, y });
    if (away < best.distance) best = { a, b, along, ...spot, distance: away };
  });
  return best;
}

/** Whether the blob touches a round thing of `radius` at (x, y). */
export function touches(blob, x, y, radius) {
  return isInside(blob, x, y) || nearestOnOutline(blob, x, y).distance <= radius;
}

/** Add the same velocity to every point of the blob. */
export function shove(blob, vx, vy) {
  for (const point of blob.points) {
    point.vx += vx;
    point.vy += vy;
  }
}

/** Forces gather on a point through a substep and are spent when it moves. */
function push(point, fx, fy) {
  point.fx += fx;
  point.fy += fy;
}

function pullSpring(blob, spring, firm) {
  const a = blob.points[spring.a];
  const b = blob.points[spring.b];
  const length = distance(a, b);
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  const parting = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
  const force = firm.spring * spring.stiffness * (length - spring.rest * blob.scale) + firm.damper * spring.damping * parting;
  push(a, force * ux, force * uy);
  push(b, -force * ux, -force * uy);
}

function pushPressure(blob, firm) {
  const half = (firm.spring * (HOLD + PRESSURE * (restArea(blob) / blobArea(blob) - 1))) / 2;
  eachEdge(blob.points, (a, b) => {
    // (dy, -dx) is the edge turned to face outwards, as long as the edge
    const fx = half * (b.y - a.y);
    const fy = half * (a.x - b.x);
    push(a, fx, fy);
    push(b, fx, fy);
  });
}

function fall(point, gravity, mass, dt) {
  const keep = 1 - AIR_DRAG * dt;
  point.vx = (point.vx + (gravity.x + point.fx / mass) * dt) * keep;
  point.vy = (point.vy + (gravity.y + point.fy / mass) * dt) * keep;
  point.x += point.vx * dt;
  point.y += point.vy * dt;
  point.fx = 0;
  point.fy = 0;
}

/**
 * A surface acting on one point: back to the surface, no speed into it,
 * and friction along it in proportion to the blow. All of it is measured
 * against the surface, which may be moving.
 */
function land(point, surface) {
  point.x = surface.x;
  point.y = surface.y;
  const vx = point.vx - surface.vx;
  const vy = point.vy - surface.vy;
  const into = -(vx * surface.nx + vy * surface.ny);
  if (into <= 0) return;
  const alongX = vx + into * surface.nx;
  const alongY = vy + into * surface.ny;
  const speed = Math.sqrt(alongX * alongX + alongY * alongY);
  const kept = speed > 0 ? Math.max(0, 1 - (FRICTION * into) / speed) : 0;
  point.vx = surface.vx + alongX * kept;
  point.vy = surface.vy + alongY * kept;
}

function touchGround(blob, terrain, dt) {
  for (const point of blob.points) {
    const surface = surfaceAt(terrain, point.x, point.y);
    if (!surface) continue;
    land(point, surface);
    blob.grounded ||= surface.ny > GROUND_FACING;
  }
  if (blob.grounded) drag(blob, dt);
}

/** A grown blob is heavy going: on the ground it loses speed, the more the bigger it is. */
function drag(blob, dt) {
  const kept = 1 - GROUND_DRAG * (blob.scale - 1) * dt;
  for (const point of blob.points) {
    point.vx *= kept;
    point.vy *= kept;
  }
}

/** How firm and how heavy the blob is at the width it has now. */
function firmness(blob) {
  const root = Math.sqrt(blob.scale);
  return { spring: blob.scale, damper: blob.scale * root, mass: blob.scale * blob.scale * POINT_SHARE };
}

/** Before a world step: the blob swells towards its size and forgets the ground. */
export function beginStep(blob) {
  const full = Math.sqrt(blob.size);
  blob.scale += Math.min(GROWTH, Math.max(-GROWTH, full - blob.scale));
  blob.grounded = false;
}

/** Move the blob through one slice of a world step. Sets `grounded` when it lands. */
export function substep(blob, terrain, gravity, dt) {
  const firm = firmness(blob);
  for (const spring of SPRINGS) pullSpring(blob, spring, firm);
  pushPressure(blob, firm);
  for (const point of blob.points) fall(point, gravity, firm.mass, dt);
  touchGround(blob, terrain, dt);
}
