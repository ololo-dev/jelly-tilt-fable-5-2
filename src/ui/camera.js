// The view: follow the blob, lean the picture with the world, and jolt it
// on a bump. Only numbers here; the drawing is in render/.

import { MAX_TILT_DEGREES, STEP_SECONDS } from '../core/constants.js';
import { blobCentre } from '../core/blob.js';

const FOLLOW_RATE = { x: 6, y: 3, spread: 2 }; // 1/s; height follows slower so jumps show
const ROOM = 2.5; // metres kept around the furthest blob
const WIDEST = 0.5; // the picture pulls back to this much of its scale, no further
const LOOK_AHEAD_SECONDS = 0.25;
const FOCUS_HEIGHT = 0.5; // where on the screen the camera's point sits, from the top
const SINK_PIXELS = 10; // how far a full charge pushes the world down
const KICK_PIXELS = 22;

function clamp(value, least, most) {
  return Math.min(most, Math.max(least, value));
}

/**
 * The middle of the blobs still in the level, and how far the furthest of
 * them is from it; the flag once they are all home.
 */
function target(world) {
  if (world.blobs.length === 0) return { x: world.flag.x, y: world.flag.y + 1, spread: 0 };
  const centres = world.blobs.map(blobCentre);
  const goal = { x: 0, y: 0, spread: 0 };
  for (const centre of centres) {
    goal.x += (centre.x + clamp(centre.vx, -6, 6) * LOOK_AHEAD_SECONDS) / centres.length;
    goal.y += (centre.y + 0.6) / centres.length;
  }
  for (const centre of centres) goal.spread = Math.max(goal.spread, Math.abs(centre.x - goal.x), Math.abs(centre.y - goal.y));
  return goal;
}

export function createCamera(world) {
  return target(world);
}

/** Ease the camera towards the blob over `seconds` of play. */
export function followBlob(camera, world, seconds) {
  const goal = target(world);
  for (const axis of ['x', 'y', 'spread']) {
    camera[axis] += (goal[axis] - camera[axis]) * (1 - Math.exp(-FOLLOW_RATE[axis] * seconds));
  }
}

/** Pixels in a metre: about 17 m across a laptop screen, 9 m across a phone. */
export function pixelsPerMetre(width, height) {
  return clamp(Math.sqrt(width * height) / 15, 36, 90);
}

/**
 * How far down the screen the bump pushes the world: it sinks while the
 * charge builds and kicks back up when the keys are let go.
 */
export function joltOffset(world) {
  if (world.charge > 0 || !world.jolt) return SINK_PIXELS * world.charge;
  const seconds = (world.steps - world.jolt.step) * STEP_SECONDS;
  const swing = SINK_PIXELS * Math.cos(26 * seconds) - KICK_PIXELS * Math.sin(26 * seconds);
  return world.jolt.strength * swing * Math.exp(-8 * seconds);
}

/** How much the picture pulls back so that blobs that are apart stay in it. */
function pullBack(width, height, spread) {
  const reach = Math.min(width, height) / 2 / pixelsPerMetre(width, height);
  return clamp(reach / (spread + ROOM), WIDEST, 1);
}

/**
 * Everything the drawing needs to place the world on a canvas. A calm view,
 * for less motion, neither leans with the world nor jolts on a bump.
 */
export function createView(width, height, camera, world, calm = false) {
  return {
    width,
    height,
    scale: pixelsPerMetre(width, height) * pullBack(width, height, camera.spread),
    focus: { x: width / 2, y: height * FOCUS_HEIGHT + (calm ? 0 : joltOffset(world)) },
    camera: { x: camera.x, y: camera.y },
    angle: calm ? 0 : (world.lean * MAX_TILT_DEGREES * Math.PI) / 180, // clockwise on screen
  };
}

/** Where a point of the level lands on the screen. */
export function toScreen(view, x, y) {
  const dx = (x - view.camera.x) * view.scale;
  const dy = -(y - view.camera.y) * view.scale;
  const cos = Math.cos(view.angle);
  const sin = Math.sin(view.angle);
  return { x: view.focus.x + dx * cos - dy * sin, y: view.focus.y + dx * sin + dy * cos };
}

/** Put a canvas into level coordinates: metres, y up, leaning with the world. */
export function enterWorld(ctx, view) {
  ctx.translate(view.focus.x, view.focus.y);
  ctx.rotate(view.angle);
  ctx.scale(view.scale, -view.scale);
  ctx.translate(-view.camera.x, -view.camera.y);
}
