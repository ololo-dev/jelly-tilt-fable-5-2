// The look of a level, laid out once from its terrain by buildScenery(): the
// outlines of the ground and the rocks, the runs of grass, the walls, the hollows
// under rocks, the pits, the far hills and the clouds. backdrop.js, ground.js and
// flagArt.js draw that picture every frame, leaning with the camera.

import { heightAt } from '../rules/terrain.js';
import { HILL_LAYERS, makeClouds, makeHill } from './backdrop.js';
import { makeRandom } from './ink.js';
import { regionOf } from './regions.js';

// The outline of every solid piece of the level, walked with the open air on the left:
// strips of ground first (their far ends cut off), then the rocks, closed.
function outlinesOf(terrain) {
  const last = terrain.strips.length - 1;
  return terrain.solids.map((solid, i) => {
    const points = solid.points.map((p) => [p.x, p.y]);
    if (i > last) return [...points, points[0]];
    // A strip that ends at a pit shows its side, all the way down.
    const outline = points.slice(0, -2);
    if (i > 0) outline.unshift([outline[0][0], solid.minY]);
    if (i < last) outline.push([outline[outline.length - 1][0], solid.minY]);
    return outline;
  });
}

// The stretches of an outline whose edges run one way: +1 for tops one can stand on
// (left to right), -1 for the undersides of rocks (right to left). Walls cut the stretches.
function runsOf(outline, way) {
  const runs = [];
  let run = null;
  for (let i = 1; i < outline.length; i++) {
    const along = Math.sign(outline[i][0] - outline[i - 1][0]) === way;
    if (!along) run = null;
    else if (run) run.push(outline[i]);
    else runs.push(run = [outline[i - 1], outline[i]]);
  }
  return runs;
}

function wallsOf(outline) {
  const out = [];
  for (let i = 1; i < outline.length; i++) {
    const [ax, ay] = outline[i - 1];
    const [bx, by] = outline[i];
    // A wall that climbs as the outline runs on faces left, toward the light.
    if (ax === bx && ay !== by) out.push({ x: ax, bottom: Math.min(ay, by), top: Math.max(ay, by), lit: by > ay });
  }
  return out;
}

// The dark shafts between two strips of ground: where the level has no floor.
function pitsOf(terrain) {
  const pits = [];
  for (let i = 1; i < terrain.strips.length; i++) {
    const from = terrain.strips[i - 1].at(-1);
    const to = terrain.strips[i][0];
    pits.push({ from: from.x, to: to.x, top: Math.max(from.y, to.y) });
  }
  return pits;
}

// The hollow under a rock, between its underside and the floor: drawn dim, as indoors.
function cavesOf(terrain, undersides) {
  return undersides.map((run) => {
    const xs = run.map(([x]) => x);
    const from = Math.min(...xs);
    const to = Math.max(...xs);
    const floors = terrain.strips.flat().filter((p) => p.x >= from && p.x <= to).map((p) => p.y);
    return { from, to, top: Math.max(...run.map(([, y]) => y)) + 0.3, bottom: Math.min(...floors, heightOr(terrain, from), heightOr(terrain, to)) - 0.3 };
  });
}

function heightOr(terrain, x) {
  const y = heightAt(terrain, x);
  return Number.isFinite(y) ? y : terrain.lowest;
}

function hangRoots(undersides, random) {
  const roots = [];
  for (const run of undersides) {
    for (const [x, y] of resample(run, 0.4)) {
      if (random() < 0.45) continue;
      roots.push({ x: x + (random() - 0.5) * 0.3, y, length: 0.12 + random() * 0.3, bend: (random() - 0.5) * 0.25, phase: random() * 6.28 });
    }
  }
  return roots;
}

// Points every `spacing` metres along a line, corners kept.
export function resample(line, spacing) {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [bx, by] = line[i];
    const pieces = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / spacing));
    for (let k = 1; k <= pieces; k++) out.push([ax + ((bx - ax) * k) / pieces, ay + ((by - ay) * k) / pieces]);
  }
  return out;
}

function scatterPebbles(terrain, random) {
  const pebbles = [];
  for (let i = 0; i < 70; i++) {
    const x = terrain.minX - 8 + random() * (terrain.maxX - terrain.minX + 16);
    const floor = heightAt(terrain, Math.min(terrain.maxX, Math.max(terrain.minX, x)));
    if (!Number.isFinite(floor)) continue;
    pebbles.push({ x, y: floor - 0.6 - random() * 3.4, size: 0.05 + random() * 0.09, turn: random() * 3.14 });
  }
  return pebbles;
}

/**
 * Lay out the scenery of a level, the same every time for the same level.
 * @param {import('../rules/levels.js').Level} level
 */
export function buildScenery(level) {
  const random = makeRandom(level.id);
  const { terrain } = level;
  const region = regionOf(level.id);
  const outlines = outlinesOf(terrain);
  const undersides = outlines.flatMap((outline) => runsOf(outline, -1));
  return {
    region,
    /** The colours of this level's region. */
    tones: region.tones,
    outlines,
    tops: outlines.flatMap((outline) => runsOf(outline, 1)),
    /** The stretches of ground one can stand on, without the tops of rocks: where plants grow. */
    groundRuns: outlines.slice(0, terrain.strips.length).flatMap((outline) => runsOf(outline, 1)),
    undersides,
    inkLines: outlines.map((outline) => resample(outline, 0.3)),
    walls: outlines.flatMap(wallsOf),
    pits: pitsOf(terrain),
    caves: cavesOf(terrain, undersides),
    roots: hangRoots(undersides, random),
    pebbles: scatterPebbles(terrain, random),
    hills: HILL_LAYERS.map((layer, index) => makeHill(layer, index, terrain, random, region.tones)),
    clouds: makeClouds(random),
    flag: level.flag,
    terrain,
  };
}

/* ---------- drawing: sky and far layers ---------- */
