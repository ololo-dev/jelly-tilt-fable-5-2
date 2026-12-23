// Behind the level: the sky with its sun or moon, the clouds, and three layers of
// far hills with their trees, each sliding more slowly than the level in front of
// it. The hills and clouds are laid out once from a seed; drawing repeats them.

import { enterWorld, visibleSpan } from './camera.js';
import { tracePolyline } from './ink.js';

/** How far below the level a far hill is filled, metres. */
const FAR_BELOW = 120;

/** Far layers, back to front. `depth` is how fast a layer slides compared to the level. */
export const HILL_LAYERS = [
  { depth: 0.2, base: 1.9, swell: 1.3, stretch: 9, tone: 'hillFar', trees: 0 },
  { depth: 0.38, base: 1.7, swell: 1.0, stretch: 6, tone: 'hillMid', trees: 0.16 },
  { depth: 0.62, base: 1.9, swell: 0.8, stretch: 4.5, tone: 'hillNear', trees: 0.3 },
];

/* ---------- laying out ---------- */

function hillHeight(layer, index, x) {
  const wave = (k) => Math.sin(x / (layer.stretch * k) + index * 2.1 + k * 1.7);
  return layer.base + layer.swell * (0.6 * wave(1) + 0.3 * wave(0.47) + 0.1 * wave(0.21));
}

export function makeHill(layer, index, terrain, random, tones) {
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
  return { ...layer, colour: tones[layer.tone], crest, trees };
}

export function makeClouds(random) {
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    clouds.push({ x: -14 + i * 5.2 + random() * 2, y: 5.4 + random() * 4.5, size: 0.7 + random() * 0.9, puffs: 3 + Math.floor(random() * 2) });
  }
  return clouds;
}

/** The sky does not lean: it is the light the world sits in. Each region has its own. */
export function drawSky(ctx, camera, scenery) {
  const { width, height } = camera;
  const { tones, region } = scenery;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, tones.skyTop);
  sky.addColorStop(0.6, tones.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const r = Math.min(width, height);
  ctx.fillStyle = tones.sun;
  for (const [size, alpha] of [[0.3, 0.25], [0.2, 0.4], [0.11, 1]]) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(width * region.light.x, height * region.light.y, r * size, 0, Math.PI * 2);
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
  ctx.fillStyle = scenery.tones.cloud;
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
  ctx.lineTo(crest[crest.length - 1][0], -FAR_BELOW);
  ctx.lineTo(crest[0][0], -FAR_BELOW);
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
