// What is solid in a level: the ground, drawn as lines of points with
// everything under a line solid, and the boxes that stand, hang or move in
// it. Between two lines of ground is a pit that drops out of the level.

import { LOST_DEPTH } from './constants.js';

const SKIN = 0.01; // how far past a face of a box to look for ground
const STILL = { vx: 0, vy: 0 }; // the ground does not move

function makeSegment([ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.sqrt(dx * dx + dy * dy);
  // Walking the points in order keeps the solid on the right hand, so the
  // free side is on the left of each line.
  return { ax, ay, dx, dy, lengthSquared: length * length, nx: -dy / length, ny: dx / length };
}

/** A line of ground with a cliff down to `depth` wherever it ends at a pit. */
function withCliffs(line, index, lines, depth) {
  const points = [...line];
  if (index > 0) points.unshift([line[0][0], depth]);
  if (index < lines.length - 1) points.push([line.at(-1)[0], depth]);
  return points;
}

function segmentsOf(points) {
  return points.slice(1).map((point, i) => makeSegment(points[i], point));
}

/**
 * level.ground is a list of lines, each a list of [x, y] points in order.
 * level.stones is a list of boxes { x, y, width, height }; a stone with
 * `opensFor: n` is a gate that gives way to a blob of size n or more.
 * `boxes` is everything solid that is not ground: the stones, and what the
 * things of the level add. A box may move: { vx, vy }.
 */
export function createTerrain(level) {
  const points = level.ground.flat();
  const lowest = Math.min(...points.map(([, y]) => y));
  const depth = lowest - 2 * LOST_DEPTH;
  const stones = (level.stones ?? []).map((stone) => ({ ...stone, open: false }));
  return {
    lines: level.ground,
    segments: level.ground.flatMap((line, i, lines) => segmentsOf(withCliffs(line, i, lines, depth))),
    stones,
    boxes: [...stones],
    minX: points[0][0],
    maxX: points.at(-1)[0],
    lowest,
  };
}

function heightOn(segment, x) {
  if (segment.dx <= 0 || x < segment.ax || x > segment.ax + segment.dx) return -Infinity;
  return segment.ay + (segment.dy * (x - segment.ax)) / segment.dx;
}

/** Height of the ground at x: the upper edge on a ledge, -Infinity over a pit. */
export function heightAt(terrain, x) {
  let height = -Infinity;
  for (const segment of terrain.segments) height = Math.max(height, heightOn(segment, x));
  return height;
}

function nearestOn(segment, x, y) {
  const along = ((x - segment.ax) * segment.dx + (y - segment.ay) * segment.dy) / segment.lengthSquared;
  const t = Math.min(1, Math.max(0, along));
  return { x: segment.ax + t * segment.dx, y: segment.ay + t * segment.dy };
}

function outwardFrom(best, x, y) {
  if (best.distance < 1e-9) return { nx: best.segment.nx, ny: best.segment.ny };
  return { nx: (best.x - x) / best.distance, ny: (best.y - y) / best.distance };
}

/** The spot on the ground lines nearest to a point in the ground, and the way out there. */
function groundSurface(terrain, x, y) {
  let best = { distance: Infinity };
  for (const segment of terrain.segments) {
    const spot = nearestOn(segment, x, y);
    const distance = Math.sqrt((spot.x - x) * (spot.x - x) + (spot.y - y) * (spot.y - y));
    if (distance < best.distance) best = { ...spot, distance, segment };
  }
  return { x: best.x, y: best.y, ...outwardFrom(best, x, y), ...STILL };
}

function inGround(terrain, x, y) {
  return x <= terrain.minX || x >= terrain.maxX || y <= heightAt(terrain, x);
}

/** Whether a point is in a box that still stands, with `slack` added around the box. */
export function inBox(box, x, y, slack = 0) {
  if (box.open) return false;
  return x > box.x - slack && x < box.x + box.width + slack && y > box.y - slack && y < box.y + box.height + slack;
}

/**
 * The nearest face of a box to a point inside it, leaving out the faces
 * that lie against the ground; the face moves as the box does.
 */
function boxSurface(terrain, box, x, y) {
  const faces = [
    { depth: x - box.x, x: box.x, y, nx: -1, ny: 0 },
    { depth: box.x + box.width - x, x: box.x + box.width, y, nx: 1, ny: 0 },
    { depth: y - box.y, x, y: box.y, nx: 0, ny: -1 },
    { depth: box.y + box.height - y, x, y: box.y + box.height, nx: 0, ny: 1 },
  ];
  const free = faces.filter((face) => !inGround(terrain, face.x + face.nx * SKIN, face.y + face.ny * SKIN));
  const { depth, ...surface } = free.reduce((best, face) => (face.depth < best.depth ? face : best));
  return { ...surface, vx: box.vx ?? 0, vy: box.vy ?? 0 };
}

/**
 * What a point runs into. Null in free space; in the ground or in a box,
 * the spot { x, y } on the surface to go back to, the way out { nx, ny }
 * and how the surface moves { vx, vy }.
 */
export function surfaceAt(terrain, x, y) {
  if (inGround(terrain, x, y)) return groundSurface(terrain, x, y);
  const box = terrain.boxes.find((candidate) => inBox(candidate, x, y));
  return box ? boxSurface(terrain, box, x, y) : null;
}
