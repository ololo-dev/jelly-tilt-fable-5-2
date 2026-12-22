// The things of a level, each drawn so that it reads as what it is before a blob
// touches it: a pale springy cap, moving air, a dark bramble with pale points, a
// slab with as many pips as its plate. (Call inside enterWorld: metres, y up.)

import { GATE_WIDTH, PLATE_WIDTH } from '../rules/things/gate.js';
import { PUFFBALL_HEIGHT } from '../rules/things/puffball.js';
import { WIND_SPEED } from '../rules/things/wind.js';
import { ease, hash } from './ink.js';
import { PALETTE } from './palette.js';

const TAU = Math.PI * 2;

/** What the drawing remembers of each thing between pictures: how far it is pressed, and its swing. */
export function makeThingArt(things) {
  return things.map(() => ({ press: 0, speed: 0 }));
}

/** Let every cap and plate follow its thing: pressed at once, springing back with a wobble. */
export function updateThingArt(art, things, dt) {
  things.forEach((thing, i) => {
    const state = art[i];
    const target = thing.kind === 'gate' ? Number(thing.weight > 0) : thing.press ?? 0;
    if (target > state.press) {
      state.press = ease(state.press, target, 0.02, dt);
      state.speed = 0;
      return;
    }
    state.speed += (-90 * (state.press - target) - 9 * state.speed) * dt;
    state.press += state.speed * dt;
  });
}

function outline(ctx, width) {
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

/* ---------- the puffball ---------- */

/** Where the spots sit on a cap: across (in half widths) and up (in heights), and how big. */
const SPOTS = [[-0.52, 0.42, 0.14], [0.05, 0.62, 0.19], [0.55, 0.36, 0.12], [-0.12, 0.26, 0.08]];

function drawPuffball(ctx, thing, state) {
  const half = thing.width / 2;
  const squash = 1 - 0.75 * (state.press / PUFFBALL_HEIGHT);
  ctx.save();
  ctx.translate(thing.x, thing.y);
  // Pressed in, the cap spreads as much as it sinks: it keeps its body.
  ctx.scale(1 / Math.sqrt(Math.max(squash, 0.4)), squash);
  ctx.fillStyle = PALETTE.puffShade;
  outline(ctx, 0.07);
  ctx.beginPath();
  ctx.moveTo(-half, 0);
  ctx.bezierCurveTo(-half * 1.08, PUFFBALL_HEIGHT * 1.25, half * 1.08, PUFFBALL_HEIGHT * 1.25, half, 0);
  ctx.quadraticCurveTo(0, -0.12, -half, 0);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.clip();
  // The lit side of the cap: everything but a shadow along its right and its skirt.
  ctx.fillStyle = PALETTE.puff;
  ctx.beginPath();
  ctx.ellipse(-half * 0.12, PUFFBALL_HEIGHT * 0.62, half * 0.98, PUFFBALL_HEIGHT * 0.62, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.puffSpot;
  for (const [across, up, size] of SPOTS) {
    ctx.beginPath();
    ctx.ellipse(across * half, up * PUFFBALL_HEIGHT, size * half, size * half * 0.55, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

/* ---------- the wind ---------- */

const STREAKS = 9;
/** How long a streak of air is, metres, and how many motes ride the wind. */
const STREAK = 1.5;
const MOTES = 7;

// One wavy streak, drawn from tail to head along the wind, fading in and out over its run.
function drawStreak(ctx, thing, k, time) {
  const run = thing.along + STREAK;
  const t = (time * WIND_SPEED * (0.75 + 0.5 * hash(k * 3 + 1)) / run + hash(k * 7 + 2)) % 1;
  const across = (hash(k * 11 + thing.seed) - 0.5) * thing.across * 0.86;
  const head = t * run - thing.along / 2;
  const fade = Math.sin(Math.PI * t);
  ctx.globalAlpha = 0.8 * fade;
  // Light streaks show on the ground and the far hills, darker ones on the sky.
  ctx.strokeStyle = k % 3 === 0 ? PALETTE.windShade : PALETTE.wind;
  ctx.lineWidth = 0.05 + 0.05 * hash(k + 5);
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const s = head - (STREAK * i) / 8;
    const sway = 0.12 * Math.sin(s * 2.4 + k * 1.7 + time * 3);
    if (i === 0) ctx.moveTo(s, across + sway);
    else ctx.lineTo(s, across + sway);
  }
  ctx.stroke();
}

// A seed carried by the wind, tumbling.
function drawMote(ctx, thing, k, time) {
  const t = (time * WIND_SPEED * 0.6 / thing.along + hash(k * 13 + 3)) % 1;
  const s = (t - 0.5) * thing.along;
  const across = (hash(k * 17 + thing.seed + 9) - 0.5) * thing.across * 0.8 + 0.25 * Math.sin(time * 2 + k);
  ctx.globalAlpha = Math.sin(Math.PI * t);
  ctx.save();
  ctx.translate(s, across);
  ctx.rotate(time * 4 + k);
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.11, 0.045, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawWind(ctx, thing, state, time) {
  // The wind's own frame: x runs the way it blows.
  const upward = Math.abs(thing.dy) > Math.abs(thing.dx);
  const frame = { along: upward ? thing.height : thing.width, across: upward ? thing.width : thing.height, seed: Math.round(thing.x * 31) };
  ctx.save();
  ctx.translate(thing.x, thing.y + thing.height / 2);
  ctx.rotate(Math.atan2(thing.dy, thing.dx));
  ctx.globalAlpha = 0.1;
  ctx.fillStyle = PALETTE.wind;
  ctx.fillRect(-frame.along / 2, -frame.across / 2, frame.along, frame.across);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let k = 0; k < STREAKS; k++) drawStreak(ctx, frame, k, time);
  ctx.fillStyle = PALETTE.windMote;
  for (let k = 0; k < MOTES; k++) drawMote(ctx, frame, k, time);
  ctx.restore();
}

/* ---------- thorns ---------- */

/** How far apart the points of a bramble stand, metres. */
const SPIKE_GAP = 0.24;

// One thorn: a dark blade with a pale point, leaning its own way.
function drawSpike(ctx, x, tall, lean, wide) {
  ctx.fillStyle = PALETTE.thorn;
  ctx.beginPath();
  ctx.moveTo(x - wide, 0);
  ctx.lineTo(x + lean, tall);
  ctx.lineTo(x + wide, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.thornTip;
  ctx.beginPath();
  ctx.moveTo(x + lean * 0.62 - wide * 0.38, tall * 0.62);
  ctx.lineTo(x + lean, tall);
  ctx.lineTo(x + lean * 0.62 + wide * 0.38, tall * 0.62);
  ctx.fill();
}

function drawThorns(ctx, thing, state, time) {
  const count = Math.max(2, Math.round(thing.width / SPIKE_GAP));
  const seed = Math.round(thing.x * 53);
  ctx.save();
  // Hanging thorns grow down from the roof they hang on.
  ctx.translate(thing.x - thing.width / 2, thing.hangs ? thing.y + thing.height : thing.y);
  if (thing.hangs) ctx.scale(1, -1);
  outline(ctx, 0.045);
  // The cane the thorns grow on: a dark loop along the foot of the patch.
  ctx.fillStyle = PALETTE.thorn;
  ctx.beginPath();
  ctx.moveTo(-0.08, -0.02);
  for (let i = 0; i <= count; i++) {
    const x = (i / count) * thing.width;
    ctx.quadraticCurveTo(x - thing.width / count / 2, 0.2 + 0.08 * hash(seed + i), x + (i === count ? 0.08 : 0), 0.04);
  }
  ctx.lineTo(thing.width + 0.08, -0.02);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) / count) * thing.width;
    const tall = thing.height * (0.72 + 0.28 * hash(seed + i * 3));
    const lean = (hash(seed + i * 5) - 0.5) * 0.22 + 0.015 * Math.sin(time * 1.6 + i);
    drawSpike(ctx, x, tall, lean, 0.085);
  }
  ctx.restore();
}

/* ---------- the gate and its plate ---------- */

// As many pips as the plate asks for, lit by the weight on it: the same row on the plate and the gate.
function drawPips(ctx, thing, x, y, across) {
  const gap = 0.3;
  for (let i = 0; i < thing.needs; i++) {
    const offset = (i - (thing.needs - 1) / 2) * gap;
    const lit = thing.opened || i < thing.weight;
    ctx.fillStyle = lit ? PALETTE.flag : PALETTE.soilDeep;
    ctx.beginPath();
    ctx.arc(x + (across ? offset : 0), y + (across ? 0 : offset), 0.095, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
}

function drawPlate(ctx, thing, state) {
  const sunk = thing.opened ? 0.09 : 0.07 * Math.max(0, state.press);
  const half = PLATE_WIDTH / 2;
  outline(ctx, 0.05);
  ctx.fillStyle = PALETTE.gateDark;
  ctx.fillRect(thing.plate - half - 0.06, thing.plateY - 0.14, PLATE_WIDTH + 0.12, 0.14);
  ctx.fillStyle = thing.opened ? PALETTE.flagShade : PALETTE.flag;
  ctx.beginPath();
  ctx.rect(thing.plate - half, thing.plateY - 0.04, PLATE_WIDTH, 0.16 - sunk);
  ctx.fill();
  ctx.stroke();
  outline(ctx, 0.035);
  drawPips(ctx, thing, thing.plate, thing.plateY - 0.38, true);
}

function drawGate(ctx, thing, state) {
  drawPlate(ctx, thing, state);
  const tall = thing.height * (1 - thing.open);
  if (tall <= 0.02) return;
  const half = GATE_WIDTH / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(thing.x - 2, thing.y, 4, thing.height + 1);
  ctx.clip();
  ctx.translate(thing.x, thing.y + tall);
  outline(ctx, 0.07);
  ctx.fillStyle = PALETTE.gate;
  ctx.beginPath();
  ctx.rect(-half, -thing.height, GATE_WIDTH, thing.height);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.gateDark;
  ctx.fillRect(half - 0.2, -thing.height, 0.2 - 0.035, thing.height - 0.035);
  // A cap in the plate's own colour: this slab belongs to that plate.
  ctx.fillStyle = PALETTE.flag;
  ctx.beginPath();
  ctx.rect(-half - 0.08, -0.22, GATE_WIDTH + 0.16, 0.22);
  ctx.fill();
  ctx.stroke();
  outline(ctx, 0.035);
  drawPips(ctx, thing, 0, -0.75 - ((thing.needs - 1) / 2) * 0.3, false);
  ctx.restore();
}

const ART = { puffball: drawPuffball, wind: drawWind, thorns: drawThorns, gate: drawGate };

/**
 * Draw the things of the world.
 * @param {ReturnType<typeof makeThingArt>} art
 */
export function drawThings(ctx, things, art, time) {
  things.forEach((thing, i) => {
    ctx.save();
    ART[thing.kind](ctx, thing, art[i], time);
    ctx.restore();
  });
}
