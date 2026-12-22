// The look of a level: sky, far hills, the ground with its grass, rocks that hang
// over the path, pits, the flag. buildScenery() lays everything out once from the
// level's terrain; the draw functions repeat that picture every frame, leaning
// with the camera.

import { FLAG_HEIGHT } from '../rules/constants.js';
import { heightAt } from '../rules/terrain.js';
import { enterWorld, visibleSpan } from './camera.js';
import { brushStroke, clamp, makeRandom, noise, tracePolyline } from './ink.js';
import { PALETTE } from './palette.js';

/** How far the ground is drawn beyond the walls and below the level, metres. */
const BEYOND = 60;
/** Width of the grass band that caps the ground, metres. */
const GRASS = 0.3;

/** Far layers, back to front. `depth` is how fast a layer slides compared to the level. */
const HILL_LAYERS = [
  { depth: 0.2, base: 1.9, swell: 1.3, stretch: 9, colour: PALETTE.hillFar, trees: 0 },
  { depth: 0.38, base: 1.7, swell: 1.0, stretch: 6, colour: PALETTE.hillMid, trees: 0.16 },
  { depth: 0.62, base: 1.9, swell: 0.8, stretch: 4.5, colour: PALETTE.hillNear, trees: 0.3 },
];

/* ---------- laying out ---------- */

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
function resample(line, spacing) {
  const out = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1];
    const [bx, by] = line[i];
    const pieces = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / spacing));
    for (let k = 1; k <= pieces; k++) out.push([ax + ((bx - ax) * k) / pieces, ay + ((by - ay) * k) / pieces]);
  }
  return out;
}

function makeTuft(random, x, y) {
  const blades = [];
  const count = 2 + Math.floor(random() * 3);
  for (let b = 0; b < count; b++) {
    blades.push({ lean: (b - (count - 1) / 2) * 0.32 + (random() - 0.5) * 0.2, length: 0.16 + random() * 0.2 });
  }
  return { x, y, blades, pale: random() < 0.45, flower: random() < 0.2, phase: random() * 6.28 };
}

function plantTufts(runs, random) {
  const tufts = [];
  for (const run of runs) {
    for (const [x, y] of resample(run, 0.45)) {
      if (random() < 0.3) continue;
      tufts.push(makeTuft(random, x + (random() - 0.5) * 0.3, y));
    }
  }
  return tufts.sort((a, b) => a.x - b.x);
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

function hillHeight(layer, index, x) {
  const wave = (k) => Math.sin(x / (layer.stretch * k) + index * 2.1 + k * 1.7);
  return layer.base + layer.swell * (0.6 * wave(1) + 0.3 * wave(0.47) + 0.1 * wave(0.21));
}

function makeHill(layer, index, terrain, random) {
  const from = terrain.minX * layer.depth - 30;
  const to = terrain.maxX * layer.depth + 30;
  const crest = [];
  for (let x = from; x <= to; x += 0.5) crest.push([x, hillHeight(layer, index, x)]);
  const trees = [];
  for (let x = from; x <= to; x += 1.1) {
    if (random() < layer.trees) {
      trees.push({ x: x + random(), y: hillHeight(layer, index, x) - 0.05, size: (0.5 + random() * 0.5) * layer.depth * 2.2 });
    }
  }
  return { ...layer, crest, trees };
}

function makeClouds(random) {
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    clouds.push({ x: -14 + i * 5.2 + random() * 2, y: 5.4 + random() * 4.5, size: 0.7 + random() * 0.9, puffs: 3 + Math.floor(random() * 2) });
  }
  return clouds;
}

/**
 * Lay out the scenery of a level, the same every time for the same level.
 * @param {import('../rules/levels.js').Level} level
 */
export function buildScenery(level) {
  const random = makeRandom(level.id);
  const { terrain } = level;
  const outlines = outlinesOf(terrain);
  const undersides = outlines.flatMap((outline) => runsOf(outline, -1));
  return {
    outlines,
    tops: outlines.flatMap((outline) => runsOf(outline, 1)),
    undersides,
    inkLines: outlines.map((outline) => resample(outline, 0.3)),
    walls: outlines.flatMap(wallsOf),
    pits: pitsOf(terrain),
    caves: cavesOf(terrain, undersides),
    tufts: plantTufts(outlines.slice(0, terrain.strips.length).flatMap((outline) => runsOf(outline, 1)), random),
    roots: hangRoots(undersides, random),
    pebbles: scatterPebbles(terrain, random),
    hills: HILL_LAYERS.map((layer, index) => makeHill(layer, index, terrain, random)),
    clouds: makeClouds(random),
    flag: level.flag,
    terrain,
  };
}

/* ---------- drawing: sky and far layers ---------- */

/** The sky does not lean: it is the light the world sits in. */
export function drawSky(ctx, camera) {
  const { width, height } = camera;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.6, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const r = Math.min(width, height);
  ctx.fillStyle = PALETTE.sun;
  for (const [size, alpha] of [[0.3, 0.25], [0.2, 0.4], [0.11, 1]]) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(width * 0.2, height * 0.18, r * size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCloud(ctx, cloud, drift) {
  const { size, puffs } = cloud;
  const x = cloud.x + drift;
  ctx.beginPath();
  for (let p = 0; p < puffs; p++) {
    const along = (p - (puffs - 1) / 2) * size * 0.8;
    const lift = size * (0.25 + 0.25 * Math.sin(p * 2.4 + cloud.x));
    ctx.moveTo(x + along + size * 0.6, cloud.y + lift);
    ctx.arc(x + along, cloud.y + lift, size * 0.6, 0, Math.PI * 2);
  }
  ctx.rect(x - puffs * size * 0.4 - size * 0.3, cloud.y - size * 0.2, puffs * size * 0.8 + size * 0.6, size * 0.5);
  ctx.fill();
}

function drawClouds(ctx, scenery, camera, time) {
  ctx.save();
  enterWorld(ctx, camera, 0.1);
  ctx.fillStyle = PALETTE.cloud;
  ctx.globalAlpha = 0.85;
  for (const cloud of scenery.clouds) drawCloud(ctx, cloud, (time * 0.05) % 5.2);
  ctx.restore();
}

function drawTree(ctx, tree) {
  const { x, y, size } = tree;
  ctx.moveTo(x + size * 0.5, y + size * 0.9);
  ctx.arc(x, y + size * 0.9, size * 0.5, 0, Math.PI * 2);
  ctx.moveTo(x + size * 0.2 + size * 0.36, y + size * 1.35);
  ctx.arc(x + size * 0.2, y + size * 1.35, size * 0.36, 0, Math.PI * 2);
  ctx.rect(x - size * 0.05, y - 0.2, size * 0.1, size * 0.7 + 0.2);
}

function drawHill(ctx, hill, camera) {
  const span = visibleSpan(camera, hill.depth);
  const crest = hill.crest.filter(([x]) => x > span.min - 1 && x < span.max + 1);
  if (crest.length < 2) return;
  ctx.save();
  enterWorld(ctx, camera, hill.depth);
  ctx.fillStyle = hill.colour;
  ctx.beginPath();
  for (const tree of hill.trees) drawTree(ctx, tree);
  ctx.fill();
  ctx.beginPath();
  tracePolyline(ctx, crest);
  ctx.lineTo(crest[crest.length - 1][0], -2 * BEYOND);
  ctx.lineTo(crest[0][0], -2 * BEYOND);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Clouds and hills behind the level. They lean with the world and slide by more slowly. */
export function drawBackdrop(ctx, scenery, camera, time) {
  drawClouds(ctx, scenery, camera, time);
  for (const hill of scenery.hills) drawHill(ctx, hill, camera);
}

/* ---------- drawing: the ground ---------- */

function traceSolids(ctx, outlines, deep) {
  ctx.beginPath();
  for (const outline of outlines) {
    tracePolyline(ctx, outline);
    const [endX, endY] = outline[outline.length - 1];
    const closed = endX === outline[0][0] && endY === outline[0][1];
    if (!closed) {
      ctx.lineTo(endX, deep);
      ctx.lineTo(outline[0][0], deep);
    }
    ctx.closePath();
  }
}

// Deeper earth: a darker bed with a slow wavy top, and dashed seams that follow the tops.
function drawStrata(ctx, scenery, span) {
  const bed = scenery.terrain.lowest - 2.4;
  ctx.fillStyle = PALETTE.soilDeep;
  ctx.beginPath();
  ctx.moveTo(span.min, bed - BEYOND);
  for (let x = span.min; x <= span.max + 1; x += 1) ctx.lineTo(x, bed + 0.5 * Math.sin(x * 0.31) + 0.25 * Math.sin(x * 0.83 + 1));
  ctx.lineTo(span.max + 1, bed - BEYOND);
  ctx.fill();
  ctx.strokeStyle = PALETTE.soilDeep;
  ctx.lineWidth = 0.07;
  ctx.lineCap = 'round';
  ctx.setLineDash([0.9, 0.5, 0.3, 0.5]);
  for (const [shift, drop] of [[0.2, 1.1], [0.4, 2.0]]) {
    ctx.beginPath();
    for (const top of scenery.tops) tracePolyline(ctx, top.map(([x, y]) => [x + shift, y - drop]));
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawPebbles(ctx, scenery, span) {
  ctx.fillStyle = PALETTE.soilLit;
  ctx.beginPath();
  for (const pebble of scenery.pebbles) {
    if (pebble.x < span.min || pebble.x > span.max) continue;
    ctx.moveTo(pebble.x + pebble.size, pebble.y);
    ctx.ellipse(pebble.x, pebble.y, pebble.size, pebble.size * 0.62, pebble.turn, 0, Math.PI * 2);
  }
  ctx.fill();
}

// Behind the ground: pits fall away into the dark, and the hollows under rocks are dim.
function drawHollows(ctx, scenery) {
  ctx.fillStyle = PALETTE.cave;
  for (const cave of scenery.caves) ctx.fillRect(cave.from, cave.bottom, cave.to - cave.from, cave.top - cave.bottom);
  for (const pit of scenery.pits) {
    const depth = ctx.createLinearGradient(0, pit.top, 0, pit.top - 4.5);
    depth.addColorStop(0, PALETTE.cave);
    depth.addColorStop(1, PALETTE.ink);
    ctx.fillStyle = depth;
    ctx.fillRect(pit.from - 0.1, pit.top - BEYOND, pit.to - pit.from + 0.2, BEYOND);
  }
}

// The underside of a rock is in its own shadow.
function drawUndersides(ctx, undersides) {
  ctx.strokeStyle = PALETTE.soilDeep;
  ctx.lineWidth = 0.9;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.beginPath();
  for (const run of undersides) tracePolyline(ctx, run);
  ctx.stroke();
}

// Roots hang from the undersides and sway a little.
function drawRoots(ctx, scenery, span, time) {
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.045;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const root of scenery.roots) {
    if (root.x < span.min || root.x > span.max) continue;
    const sway = root.bend + 0.05 * Math.sin(time * 1.3 + root.phase);
    ctx.moveTo(root.x, root.y + 0.02);
    ctx.quadraticCurveTo(root.x, root.y - root.length * 0.6, root.x + sway, root.y - root.length);
  }
  ctx.stroke();
}

// Walls: the face toward the sun gets a lit band, the face away from it gets hatching.
function drawWalls(ctx, scenery) {
  ctx.lineCap = 'round';
  for (const wall of scenery.walls) {
    const inward = wall.lit ? 1 : -1;
    if (wall.lit) {
      ctx.fillStyle = PALETTE.soilLit;
      ctx.fillRect(wall.x, wall.bottom - 0.4, 0.22, wall.top - wall.bottom + 0.4 - GRASS);
    }
    ctx.strokeStyle = wall.lit ? PALETTE.soil : PALETTE.soilDeep;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    for (let y = wall.bottom + 0.2; y < wall.top - GRASS; y += 0.3) {
      const reach = 0.35 + 0.3 * noise(y * 3, 5);
      ctx.moveTo(wall.x + inward * 0.06, y);
      ctx.lineTo(wall.x + inward * (0.3 + reach), y - 0.05);
    }
    ctx.stroke();
  }
}

// The grass caps every stretch one can stand on: a band, a ragged fringe under it, a lit rim.
function drawGrassBand(ctx, runs) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.strokeStyle = PALETTE.grass;
  ctx.lineWidth = GRASS * 2;
  ctx.beginPath();
  for (const run of runs) tracePolyline(ctx, run);
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.2;
  ctx.setLineDash([0.02, 0.42, 0.3, 0.36]);
  ctx.beginPath();
  for (const run of runs) tracePolyline(ctx, run.map(([x, y]) => [x, y - GRASS - 0.03]));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = PALETTE.grassRim;
  ctx.lineWidth = 0.09;
  ctx.beginPath();
  for (const run of runs) tracePolyline(ctx, run.map(([x, y]) => [x, y - 0.075]));
  ctx.stroke();
}

// The longest stretch of a line that is in view, so far-off parts cost nothing.
function inView(line, span, camera) {
  const low = camera.y - (span.max - span.min) / 2;
  const seen = ([x, y]) => x > span.min - 1 && x < span.max + 1 && y > low - 1;
  const from = line.findIndex(seen);
  return from < 0 ? [] : line.slice(from, line.findLastIndex(seen) + 1);
}

function drawInkLines(ctx, scenery, span, camera) {
  ctx.fillStyle = PALETTE.ink;
  for (const whole of scenery.inkLines) {
    const line = inView(whole, span, camera);
    if (line.length < 2) continue;
    brushStroke(ctx, line, (i) => 0.055 + 0.02 * noise(line[i][0] * 0.8 + line[i][1] * 0.8, 3));
  }
}

// How far a tuft is pushed over by the blobs standing on it: -1 to 1.
function pressOf(tuft, feet) {
  let press = 0;
  for (const foot of feet) {
    const dx = tuft.x - foot.x;
    const reach = foot.reach + 0.4;
    if (Math.abs(dx) > reach || Math.abs(tuft.y - foot.y) > 0.8) continue;
    press += Math.sign(dx || 1) * (1 - Math.abs(dx) / reach);
  }
  return clamp(press, -1, 1);
}

function traceBlade(ctx, tuft, blade, lean) {
  const angle = blade.lean + lean;
  const tipX = tuft.x + Math.sin(angle) * blade.length;
  const tipY = tuft.y + Math.cos(angle) * blade.length;
  ctx.moveTo(tuft.x, tuft.y - 0.03);
  ctx.quadraticCurveTo(tuft.x, tuft.y + blade.length * 0.6, tipX, tipY);
  return [tipX, tipY];
}

function drawTufts(ctx, scenery, span, time, feet, pale) {
  const heads = [];
  ctx.beginPath();
  for (const tuft of scenery.tufts) {
    if (tuft.pale !== pale || tuft.x < span.min || tuft.x > span.max) continue;
    const lean = 0.12 * Math.sin(time * 1.6 + tuft.phase) + 1.1 * pressOf(tuft, feet);
    let tip = null;
    for (const blade of tuft.blades) tip = traceBlade(ctx, tuft, blade, lean);
    if (tuft.flower) heads.push(tip);
  }
  ctx.strokeStyle = pale ? PALETTE.grassRim : PALETTE.grass;
  ctx.lineWidth = 0.055;
  ctx.stroke();
  return heads;
}

function drawFlowerHeads(ctx, heads) {
  for (const [colour, size] of [[PALETTE.paper, 0.075], [PALETTE.flag, 0.032]]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (const [x, y] of heads) {
      ctx.moveTo(x + size, y);
      ctx.arc(x, y, size, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

/**
 * The ground of the level, in the level's own metres (call inside enterWorld).
 * @param {{x: number, y: number, reach: number}[]} feet  where blobs touch down, to press the grass
 */
export function drawGround(ctx, scenery, camera, time, feet) {
  const span = visibleSpan(camera);
  drawHollows(ctx, scenery);
  drawTufts(ctx, scenery, span, time, feet, false);
  ctx.save();
  traceSolids(ctx, scenery.outlines, scenery.terrain.lowest - BEYOND);
  ctx.fillStyle = PALETTE.soil;
  ctx.fill();
  ctx.clip();
  drawStrata(ctx, scenery, span);
  drawPebbles(ctx, scenery, span);
  drawUndersides(ctx, scenery.undersides);
  drawGrassBand(ctx, scenery.tops);
  drawWalls(ctx, scenery);
  ctx.restore();
  drawRoots(ctx, scenery, span, time);
  drawInkLines(ctx, scenery, span, camera);
  drawFlowerHeads(ctx, drawTufts(ctx, scenery, span, time, feet, true));
}

/* ---------- drawing: the flag ---------- */

function flagCloth(top, time, lively) {
  const upper = [];
  const lower = [];
  for (let s = 0; s <= 1.001; s += 0.125) {
    const wave = Math.sin(time * (4 + 4 * lively) - s * 5) * 0.09 * s * (1 + lively);
    upper.push([top[0] + s * 1.15, top[1] - s * 0.22 + wave]);
    lower.push([top[0] + s * 1.15, top[1] - 0.62 + s * 0.22 + wave]);
  }
  return [...upper, ...lower.reverse()];
}

/**
 * The flag on its pole (call inside enterWorld).
 * @param {number} cheer  0 while the level is being played, rising to 1 once it is finished
 */
export function drawFlag(ctx, scenery, time, cheer) {
  const { x, y } = scenery.flag;
  const top = [x, y + FLAG_HEIGHT];
  const cloth = flagCloth([x + 0.03, top[1] - 0.06], time, cheer);
  ctx.fillStyle = PALETTE.flag;
  ctx.beginPath();
  tracePolyline(ctx, cloth);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  brushStroke(ctx, cloth, (i) => 0.04 + 0.012 * noise(i, 9), true);
  ctx.lineCap = 'round';
  for (const [colour, width] of [[PALETTE.ink, 0.13], [PALETTE.paper, 0.05]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y - 0.05);
    ctx.lineTo(top[0], top[1]);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(top[0], top[1] + 0.05, 0.1, 0, Math.PI * 2);
  ctx.fill();
}
