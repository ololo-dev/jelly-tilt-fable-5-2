// The ground of a level as it is drawn every frame: the soil with its strata and
// pebbles, the hollows under rocks, roots, lit and shaded walls, the band of grass
// on top and the inked outline. Everything was laid out by buildScenery().

import { visibleSpan } from './camera.js';
import { brushStroke, noise, tracePolyline } from './ink.js';
import { PALETTE } from './palette.js';

/** How far the ground is drawn beyond the walls and below the level, metres. */
const BEYOND = 60;

/** Width of the grass band that caps the ground, metres. */
const GRASS = 0.3;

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
  ctx.fillStyle = scenery.tones.soilDeep;
  ctx.beginPath();
  ctx.moveTo(span.min, bed - BEYOND);
  for (let x = span.min; x <= span.max + 1; x += 1) ctx.lineTo(x, bed + 0.5 * Math.sin(x * 0.31) + 0.25 * Math.sin(x * 0.83 + 1));
  ctx.lineTo(span.max + 1, bed - BEYOND);
  ctx.fill();
  ctx.strokeStyle = scenery.tones.soilDeep;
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
  ctx.fillStyle = scenery.tones.soilLit;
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
  ctx.fillStyle = scenery.tones.cave;
  for (const cave of scenery.caves) ctx.fillRect(cave.from, cave.bottom, cave.to - cave.from, cave.top - cave.bottom);
  for (const pit of scenery.pits) {
    const depth = ctx.createLinearGradient(0, pit.top, 0, pit.top - 4.5);
    depth.addColorStop(0, scenery.tones.cave);
    depth.addColorStop(1, PALETTE.ink);
    ctx.fillStyle = depth;
    ctx.fillRect(pit.from - 0.1, pit.top - BEYOND, pit.to - pit.from + 0.2, BEYOND);
  }
}

// The underside of a rock is in its own shadow.
function drawUndersides(ctx, undersides, tones) {
  ctx.strokeStyle = tones.soilDeep;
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
      ctx.fillStyle = scenery.tones.soilLit;
      ctx.fillRect(wall.x, wall.bottom - 0.4, 0.22, wall.top - wall.bottom + 0.4 - GRASS);
    }
    ctx.strokeStyle = wall.lit ? scenery.tones.soil : scenery.tones.soilDeep;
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
function drawGrassBand(ctx, runs, tones) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.strokeStyle = tones.grass;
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
  ctx.strokeStyle = tones.grassRim;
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

/** The ground of the level, in the level's own metres (call inside enterWorld). */
export function drawGround(ctx, scenery, camera, time) {
  const span = visibleSpan(camera);
  drawHollows(ctx, scenery);
  ctx.save();
  traceSolids(ctx, scenery.outlines, scenery.terrain.lowest - BEYOND);
  ctx.fillStyle = scenery.tones.soil;
  ctx.fill();
  ctx.clip();
  drawStrata(ctx, scenery, span);
  drawPebbles(ctx, scenery, span);
  drawUndersides(ctx, scenery.undersides, scenery.tones);
  drawGrassBand(ctx, scenery.tops, scenery.tones);
  drawWalls(ctx, scenery);
  ctx.restore();
  drawRoots(ctx, scenery, span, time);
  drawInkLines(ctx, scenery, span, camera);
}

/* ---------- drawing: the flag ---------- */
