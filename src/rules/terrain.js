// The ground of a level, as solid pieces.
// A strip is a line of points, left to right: everything under the line is solid.
// The first strip is also solid beyond its left end and the last beyond its right
// end (the end walls); where one strip stops and the next begins there is a pit.
// A rock is a closed outline that is solid inside: an overhang, the roof of a squeeze.

/**
 * @typedef {{x: number, y: number}} Point
 * @typedef {{ax: number, ay: number, dx: number, dy: number, len2: number, nx: number, ny: number}} Segment
 * @typedef {{points: Point[], segments: Segment[], minX: number, maxX: number, minY: number, maxY: number}} Solid
 * @typedef {{solids: Solid[], strips: Point[][], rocks: Point[][], tops: Segment[],
 *   minX: number, maxX: number, lowest: number}} Terrain
 * @typedef {{x: number, y: number, nx: number, ny: number, depth: number}} Contact
 */

/** How far the end walls and the earth under the strips reach, metres. */
export const BEYOND = 60;

function makeSegment(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  // Walking a solid's outline clockwise, the open air is on the left of the direction of travel.
  return { ax: a.x, ay: a.y, dx, dy, len2: len * len, nx: (0 - dy) / len, ny: dx / len };
}

/** A solid piece from its outline, walked with the open air on the left. @returns {Solid} */
export function makeSolid(points) {
  const segments = points.map((p, i) => makeSegment(p, points[(i + 1) % points.length]));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return {
    points,
    segments: segments.filter((s) => s.len2 > 0),
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

// A strip closed into a solid: straight down into the earth at a pit, far outward at an end wall.
function closeStrip(strip, isFirst, isLast, floor) {
  const first = strip[0];
  const last = strip[strip.length - 1];
  const left = isFirst ? first.x - BEYOND : first.x;
  const right = isLast ? last.x + BEYOND : last.x;
  return [{ x: left, y: first.y }, ...strip, { x: right, y: last.y }, { x: right, y: floor }, { x: left, y: floor }];
}

function twiceArea(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const next = points[(i + 1) % points.length];
    sum += points[i].x * next.y - next.x * points[i].y;
  }
  return sum;
}

/**
 * @param {Point[][]} strips  the ground lines, left to right
 * @param {Point[][]} rocks  closed outlines of solid rock, wound either way
 * @returns {Terrain}
 */
export function makeTerrain(strips, rocks = []) {
  const lowest = Math.min(...strips.flat().map((p) => p.y));
  const solids = strips.map((strip, i) => makeSolid(closeStrip(strip, i === 0, i === strips.length - 1, lowest - BEYOND)));
  for (const rock of rocks) solids.push(makeSolid(twiceArea(rock) > 0 ? rock.toReversed() : rock));
  const tops = [];
  for (const strip of strips) {
    for (let i = 0; i + 1 < strip.length; i++) tops.push(makeSegment(strip[i], strip[i + 1]));
  }
  return {
    solids,
    strips,
    rocks,
    tops: tops.filter((s) => s.dx !== 0),
    minX: strips[0][0].x,
    maxX: strips[strips.length - 1].at(-1).x,
    lowest,
  };
}

/** Height of the ground at x: the top of a step where two heights meet, -Infinity over a pit. */
export function heightAt(terrain, x) {
  let top = -Infinity;
  for (const s of terrain.tops) {
    const t = (x - s.ax) / s.dx;
    if (t >= 0 && t <= 1) top = Math.max(top, s.ay + t * s.dy);
  }
  return top;
}

// Even-odd rule: a ray from the point to the right crosses the outline an odd number of times.
function contains(solid, x, y) {
  if (x < solid.minX || x > solid.maxX || y < solid.minY || y > solid.maxY) return false;
  let inside = false;
  for (const s of solid.segments) {
    const by = s.ay + s.dy;
    if (s.ay > y === by > y) continue;
    if (x < s.ax + ((y - s.ay) / s.dy) * s.dx) inside = !inside;
  }
  return inside;
}

/** True when (x, y) is inside the ground or a rock. */
export function isSolid(terrain, x, y) {
  return terrain.solids.some((solid) => contains(solid, x, y));
}

function closestOnSegment(s, x, y) {
  const t = Math.min(1, Math.max(0, ((x - s.ax) * s.dx + (y - s.ay) * s.dy) / s.len2));
  return { x: s.ax + t * s.dx, y: s.ay + t * s.dy };
}

function closestOn(segments, x, y) {
  let best = null;
  let bestD2 = Infinity;
  let bestSegment = null;
  for (const s of segments) {
    const c = closestOnSegment(s, x, y);
    const d2 = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d2 < bestD2) {
      best = c;
      bestD2 = d2;
      bestSegment = s;
    }
  }
  return { x: best.x, y: best.y, nx: bestSegment.nx, ny: bestSegment.ny, depth: Math.sqrt(bestD2) };
}

/**
 * The nearest point of any surface to (x, y), with the surface normal there
 * (pointing into the open air) and how far (x, y) is from it.
 * @returns {Contact}
 */
export function closestSurface(terrain, x, y) {
  return closestOn(terrain.solids.flatMap((solid) => solid.segments), x, y);
}

/**
 * If (x, y) is inside a solid, where that solid pushes it back to and along which normal.
 * Deep inside a corner the push follows the way out rather than one face's normal.
 * @returns {Contact | null}
 */
export function contactAt(terrain, x, y) {
  const solid = terrain.solids.find((candidate) => contains(candidate, x, y));
  if (!solid) return null;
  const c = closestOn(solid.segments, x, y);
  if (c.depth > 1e-9) {
    c.nx = (c.x - x) / c.depth;
    c.ny = (c.y - y) / c.depth;
  }
  return c;
}

/** The same terrain with one more solid piece in it: a door, say. The first terrain is left as it was. */
export function withSolid(terrain, solid) {
  return { ...terrain, solids: [...terrain.solids, solid] };
}

/**
 * Where a thing of a level file stands: at `y` if the file gives one, else `above` the
 * ground at its x (on it, when neither is given), the way a berry is placed.
 * @param {{x: number, y?: number, above?: number}} spec
 */
export function footOf(terrain, spec) {
  return spec.y ?? heightAt(terrain, spec.x) + (spec.above ?? 0);
}
