// The level as a floating island: the ground line on top, rock underneath,
// moss on everything that faces up, and plants that droop with gravity.

import { heightAt } from '../../core/terrain.js';
import { chance, PALETTE } from './palette.js';

const RIM = 3.5; // rock beyond the end walls
const BELLY = 6; // how deep the underside hangs
const LAYER_DEPTHS = [1.1, 2.5, 4.2]; // rock layers under the surface
const PLANT_GAP = 1.7;
const FAR = 500; // further than any level reaches
const DROOP = 0.3; // how far a plant's tip hangs over at full tilt, for its height

const shapes = new WeakMap(); // terrain -> the island built around it

function addLine(ctx, points) {
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
}

function trace(ctx, points) {
  ctx.beginPath();
  addLine(ctx, points);
}

/** The jagged underside, from the right rim round to the left. */
function underside(terrain, floor) {
  const teeth = 30;
  const points = [];
  for (let i = 0; i <= teeth; i++) {
    const across = i / teeth;
    const hang = Math.sin(Math.PI * across) ** 0.6;
    const tooth = i % 2 ? 0.6 + 1.8 * chance(i) : 0;
    points.push([terrain.maxX + RIM - across * (terrain.maxX - terrain.minX + 2 * RIM), floor - 1.5 - (BELLY + tooth) * hang]);
  }
  return points;
}

/** The surface as the rock sees it: the wall tops carry on over the rims. */
function surfaceAt(terrain, top, x) {
  return x <= terrain.minX || x >= terrain.maxX ? top : heightAt(terrain, x);
}

function layerLine(terrain, top, depth) {
  const points = [];
  for (let x = terrain.minX - RIM; x <= terrain.maxX + RIM; x += 0.5) {
    points.push([x, surfaceAt(terrain, top, x) - depth - 0.22 * Math.sin(x * 0.8 + depth * 3)]);
  }
  return [...points, [terrain.maxX + RIM, -99], [terrain.minX - RIM, -99]];
}

function nearStep(terrain, x) {
  return Math.abs(heightAt(terrain, x - 0.5) - heightAt(terrain, x + 0.5)) > 0.6;
}

function plantsOn(terrain) {
  const plants = [];
  for (let n = 1, x = terrain.minX + 1; x < terrain.maxX - 0.8; n++, x += PLANT_GAP * (0.6 + chance(n))) {
    if (nearStep(terrain, x)) continue;
    plants.push({ x, y: heightAt(terrain, x), seed: n, bloom: chance(n + 7) > 0.55, size: 0.7 + 0.6 * chance(n + 3) });
  }
  return plants;
}

/** The stretches of surface that face up: the line broken at every wall. */
function turfRuns(line) {
  const runs = [[line[0]]];
  for (let i = 1; i < line.length; i++) {
    if (line[i][0] === line[i - 1][0]) runs.push([]);
    runs.at(-1).push(line[i]);
  }
  return runs;
}

function buildIsland(terrain) {
  const points = terrain.lines.flat();
  const top = Math.max(...points.map(([, y]) => y));
  const rims = [[terrain.maxX + RIM, top], ...underside(terrain, terrain.lowest), [terrain.minX - RIM, top]];
  return {
    outline: [...points, ...rims],
    layers: LAYER_DEPTHS.map((depth) => layerLine(terrain, top, depth)),
    turf: turfRuns([[terrain.minX - RIM, top], ...points, [terrain.maxX + RIM, top]]),
    plants: plantsOn(terrain),
  };
}

function islandFor(terrain) {
  if (!shapes.has(terrain)) shapes.set(terrain, buildIsland(terrain));
  return shapes.get(terrain);
}

function drawRock(ctx, island) {
  trace(ctx, island.outline);
  ctx.fillStyle = PALETTE.rock[0];
  ctx.fill();
  ctx.clip();
  island.layers.forEach((layer, i) => {
    trace(ctx, layer);
    ctx.fillStyle = PALETTE.rock[i + 1];
    ctx.fill();
  });
}

/** Moss on every stretch that faces up. Clipped to the rock, so it never rises above the ground line. */
function drawMoss(ctx, turf) {
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const run of turf) addLine(ctx, run);
  for (const [colour, width] of [[PALETTE.mossShade, 0.56], [PALETTE.moss, 0.3]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function drawStalk(ctx, plant, lean, reach, height) {
  ctx.beginPath();
  ctx.moveTo(plant.x, plant.y);
  ctx.quadraticCurveTo(plant.x + reach * 0.3, plant.y + height * 0.7, plant.x + reach + lean * height * DROOP, plant.y + height);
  ctx.stroke();
}

function drawBloom(ctx, plant, lean) {
  const height = 0.62 * plant.size;
  drawStalk(ctx, plant, lean, 0, height);
  ctx.fillStyle = PALETTE.bloom[plant.seed % PALETTE.bloom.length];
  ctx.beginPath();
  ctx.arc(plant.x + lean * height * DROOP, plant.y + height, 0.11 * plant.size, 0, Math.PI * 2);
  ctx.fill();
}

function drawTuft(ctx, plant, lean) {
  for (const side of [-1, 0, 1]) drawStalk(ctx, plant, lean, side * 0.13, (0.3 - 0.07 * Math.abs(side)) * plant.size);
}

/** Plants hang towards gravity, so they bend as the island tilts. */
function drawPlants(ctx, plants, lean, seconds) {
  ctx.strokeStyle = PALETTE.mossShade;
  ctx.lineWidth = 0.05;
  for (const plant of plants) {
    const sway = lean + 0.08 * Math.sin(seconds * 1.3 + plant.seed);
    (plant.bloom ? drawBloom : drawTuft)(ctx, plant, sway);
  }
}

/** Nothing is drawn over a pit: the island is cut through between two lines of ground. */
function leavePits(ctx, terrain) {
  ctx.beginPath();
  terrain.lines.forEach((line, i, lines) => {
    const from = i === 0 ? terrain.minX - FAR : line[0][0];
    const to = i === lines.length - 1 ? terrain.maxX + FAR : line.at(-1)[0];
    ctx.rect(from, -FAR, to - from, 2 * FAR);
  });
  ctx.clip();
}

export function drawIsland(ctx, world, seconds) {
  const island = islandFor(world.terrain);
  ctx.save();
  leavePits(ctx, world.terrain);
  drawPlants(ctx, island.plants, world.lean, seconds);
  drawRock(ctx, island);
  drawMoss(ctx, island.turf);
  ctx.restore();
}
