// The camera: where the world sits on the screen. The whole level is drawn
// leaning by the world's tilt about the camera's focus, so that down on the
// screen is where gravity pulls.

import { centreOf, velocityOf } from '../rules/softbody.js';
import { clamp, ease } from './ink.js';

/** Where on the screen the camera's focus is drawn, as shares of width and height. */
const PIVOT = { x: 0.5, y: 0.58 };
/** The square root of the screen's area shows this many metres. */
const METRES_ACROSS = 10.8;
/** How far ahead of a moving blob the camera looks: seconds of travel, capped in metres. */
const LOOK_AHEAD = { seconds: 0.35, max: 2.2 };
/** Room kept around the blobs when there are several to keep in view, metres. */
const ROOM = { across: 5, up: 4 };
/** The camera never backs off further than this share of its usual scale. */
const WIDEST = 0.45;
/** The jolt of a bump: a quick, well damped spring, in metres along the level's "up". */
const JOLT = { stiffness: 900, damping: 26, kick: 2.6, dip: 0.16 };

export function makeCamera() {
  return {
    /** Focus in the level, metres. */
    x: 0,
    y: 0,
    /** Lean of the picture, radians. */
    tilt: 0,
    /** Pixels per metre now, and when one blob fills the view. */
    scale: 80,
    fullScale: 80,
    width: 0,
    height: 0,
    /** The world hops by this many metres when it is bumped. */
    lift: 0,
    liftSpeed: 0,
    /** True until the camera has been placed once: the first frame does not glide in. */
    fresh: true,
    /** True when the player asked for less motion: the picture stays upright and does not hop. */
    calm: false,
  };
}

export function resizeCamera(camera, width, height) {
  camera.width = width;
  camera.height = height;
  camera.fullScale = Math.sqrt(width * height) / METRES_ACROSS;
  camera.scale = camera.fullScale;
}

// The box around all the blobs, with the way the biggest one is going.
function crowdOf(blobs) {
  const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, vx: 0, radius: 0.5 };
  let biggest = 0;
  for (const blob of blobs) {
    const c = centreOf(blob);
    box.minX = Math.min(box.minX, c.x - blob.radius);
    box.maxX = Math.max(box.maxX, c.x + blob.radius);
    box.minY = Math.min(box.minY, c.y - blob.radius);
    box.maxY = Math.max(box.maxY, c.y + blob.radius);
    if (blob.size > biggest) {
      biggest = blob.size;
      box.vx = velocityOf(blob).x;
      box.radius = blob.radius;
    }
  }
  return box;
}

// Where to look and how far to back off so that every blob is in view.
function targetFor(camera, blobs) {
  const box = crowdOf(blobs);
  const fit = Math.min(
    camera.width / (box.maxX - box.minX + ROOM.across),
    camera.height / (box.maxY - box.minY + ROOM.up),
  );
  return {
    x: (box.minX + box.maxX) / 2 + clamp(box.vx * LOOK_AHEAD.seconds, -LOOK_AHEAD.max, LOOK_AHEAD.max),
    y: (box.minY + box.maxY) / 2 + 0.5,
    // A grown blob gets a wider view, so that it still sees where it is going.
    scale: clamp(fit, camera.fullScale * WIDEST, camera.fullScale / (0.7 + 0.6 * box.radius)),
  };
}

function springLift(camera, rest, dt) {
  const pull = -JOLT.stiffness * (camera.lift - rest) - JOLT.damping * camera.liftSpeed;
  camera.liftSpeed += pull * dt;
  camera.lift += camera.liftSpeed * dt;
}

/** Follow the blobs, lean with the world, sink while the bump is charged. */
export function followWorld(camera, world, dt) {
  camera.tilt = camera.calm ? 0 : world.tilt;
  if (camera.calm) resetLift(camera);
  else springLift(camera, -JOLT.dip * world.charge, Math.min(dt, 1 / 30));
  if (world.blobs.length === 0) return;
  const target = targetFor(camera, world.blobs);
  const snap = camera.fresh;
  camera.x = snap ? target.x : ease(camera.x, target.x, 0.14, dt);
  camera.y = snap ? target.y : ease(camera.y, target.y, 0.2, dt);
  camera.scale = snap ? target.scale : ease(camera.scale, target.scale, 0.3, dt);
  camera.fresh = false;
}

/** The world was bumped: it hops, unless less motion was asked for. */
export function joltCamera(camera, power) {
  if (!camera.calm) camera.liftSpeed += JOLT.kick * power;
}

function resetLift(camera) {
  camera.lift = 0;
  camera.liftSpeed = 0;
}

/** Forget where the camera was, so the next frame starts on the blob. */
export function resetCamera(camera) {
  camera.fresh = true;
  resetLift(camera);
}

/**
 * Where a point of the level lands on the screen. A `depth` below 1 is a far
 * layer that slides past more slowly.
 * @returns {[number, number]}
 */
export function project(camera, x, y, depth = 1) {
  const dx = (x - camera.x * depth) * camera.scale;
  const dy = -(y - camera.y * depth + camera.lift) * camera.scale;
  const cos = Math.cos(camera.tilt);
  const sin = Math.sin(camera.tilt);
  return [camera.width * PIVOT.x + dx * cos - dy * sin, camera.height * PIVOT.y + dx * sin + dy * cos];
}

/** Set the canvas up so that drawing happens in the level's metres, y up, leaning. */
export function enterWorld(ctx, camera, depth = 1) {
  ctx.translate(camera.width * PIVOT.x, camera.height * PIVOT.y);
  ctx.rotate(camera.tilt);
  ctx.scale(camera.scale, -camera.scale);
  ctx.translate(-camera.x * depth, -camera.y * depth + camera.lift);
}

/** The span of x that can be on screen in a layer, however the world leans. */
export function visibleSpan(camera, depth = 1) {
  const reach = Math.hypot(camera.width * 0.5, camera.height * PIVOT.y) / camera.scale;
  return { min: camera.x * depth - reach, max: camera.x * depth + reach };
}
