// Dollop's acting: which face goes with what the blob is doing, eased from pose
// to pose so that nothing snaps. The poses are the whole vocabulary; the body
// itself is acted by the physics.

import { DT } from '../rules/constants.js';
import { restRadiusOf, velocityOf } from '../rules/softbody.js';
import { clamp, ease, hash, noise } from './ink.js';

/**
 * The pose of the face. eye: 0 shut to 1 open (more is wide-eyed); happy: shut eyes
 * curve up instead of down; mouth: 0 closed to 1 open; smile: -1 to 1; gaze: -1 to 1;
 * lean: radians; wide and tall: stretch with the body.
 * @typedef {{eye: number, happy: number, mouth: number, smile: number,
 *   gazeX: number, gazeY: number, lean: number, wide: number, tall: number}} Face
 */

const POSES = {
  rest: { eye: 1, mouth: 0, smile: 0.7, happy: 0 },
  fast: { eye: 1.08, mouth: 0.6, smile: 1, happy: 0 },
  brace: { eye: 0.5, mouth: 0, smile: -0.8, happy: 0 },
  air: { eye: 1.3, mouth: 1, smile: 0, happy: 0 },
  wince: { eye: 0, mouth: 0, smile: -0.5, happy: 0 },
  cheer: { eye: 0, mouth: 1, smile: 1, happy: 1 },
  yum: { eye: 0, mouth: 0.5, smile: 1, happy: 1 },
  reach: { eye: 1.15, mouth: 0.35, smile: 0.9, happy: 0 },
};

/** The face of a blob that has come home: it leaves cheering. @type {Face} */
export const CHEER_FACE = Object.freeze({ ...POSES.cheer, gazeX: 0, gazeY: -0.4, lean: 0, wide: 1, tall: 1 });

/** A landing harder than this makes Dollop wince, m/s. */
const WINCE_SPEED = 3.5;
const WINCE_TIME = 0.22;
const BLINK_TIME = 0.16;
/** How long a blob savours a berry, seconds. */
const YUM_TIME = 0.5;
/** Rolling faster than this opens the mouth, m/s. */
const FAST = 4;

/** @param {number} seed  blobs with different seeds blink and look about at different moments */
export function makeActor(seed = 0) {
  return {
    /** @type {Face} */
    face: { ...POSES.rest, gazeX: 0, gazeY: 0, lean: 0, wide: 1, tall: 1 },
    /** How open the eyes are before the blink is laid over them. */
    open: 1,
    wince: 0,
    yum: 0,
    blink: 0,
    blinkIn: 0.6 + 2 * hash(seed + 0.5),
    blinks: seed * 17,
    time: seed * 3.7,
  };
}

/** A hard landing: shut the eyes for a moment. */
export function landActor(actor, speed) {
  if (speed > WINCE_SPEED) actor.wince = WINCE_TIME;
}

/** A berry was eaten: shut the eyes and enjoy it for a moment. */
export function feedActor(actor) {
  actor.yum = YUM_TIME;
}

// The first thing on this list that is true decides the face.
const MOODS = [
  ['wince', (actor) => actor.wince > 0],
  ['yum', (actor) => actor.yum > 0],
  ['brace', (actor, world) => world.charge > 0],
  ['air', (actor, world, blob) => blob.airSteps * DT > 0.06],
  ['reach', (actor, world) => world.gathering],
  ['fast', (actor, world, blob, speed) => speed > FAST],
];

function moodOf(actor, world, blob, speed) {
  const mood = MOODS.find(([, fits]) => fits(actor, world, blob, speed));
  return mood ? mood[0] : 'rest';
}

// The blob's velocity as the screen shows it: the picture leans, so the velocity does too.
function onScreen(v, tilt) {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  return { x: v.x * cos + v.y * sin, y: v.x * sin - v.y * cos };
}

// Where the eyes look: ahead when moving, up while charging, around when idle.
function gazeFor(actor, world, v, speed) {
  if (world.charge > 0) return { x: 0, y: -0.9 };
  if (speed < 0.3) return { x: 0.8 * noise(actor.time * 0.45, 1), y: 0.35 * noise(actor.time * 0.3, 2) };
  return { x: v.x / (speed + 2), y: v.y / (speed + 2) };
}

function updateBlink(actor, dt) {
  actor.blinkIn -= dt;
  actor.blink = Math.max(0, actor.blink - dt);
  if (actor.blinkIn > 0) return;
  actor.blink = BLINK_TIME;
  actor.blinkIn = 2 + 3 * hash(actor.blinks++);
}

// How much the ring is stretched along the screen's two axes, compared to round.
function stretchOf(blob, tilt) {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  let minA = Infinity, maxA = -Infinity, minU = Infinity, maxU = -Infinity;
  for (let i = 0; i < blob.n; i++) {
    const across = blob.x[i] * cos + blob.y[i] * sin;
    const up = blob.y[i] * cos - blob.x[i] * sin;
    minA = Math.min(minA, across);
    maxA = Math.max(maxA, across);
    minU = Math.min(minU, up);
    maxU = Math.max(maxU, up);
  }
  const size = restRadiusOf(blob) * 2;
  return { wide: (maxA - minA) / size, tall: (maxU - minU) / size };
}

/**
 * Move the face toward the pose that fits what its blob is doing now.
 * @param {import('../rules/softbody.js').Blob & {airSteps: number}} blob
 */
export function updateActor(actor, world, blob, dt) {
  actor.time += dt;
  actor.wince = Math.max(0, actor.wince - dt);
  actor.yum = Math.max(0, actor.yum - dt);
  updateBlink(actor, dt);
  const v = onScreen(velocityOf(blob), world.tilt);
  const speed = Math.hypot(v.x, v.y);
  const pose = POSES[moodOf(actor, world, blob, speed)];
  const gaze = gazeFor(actor, world, v, speed);
  const stretch = stretchOf(blob, world.tilt);
  const { face } = actor;
  const shut = Math.sin((Math.PI * actor.blink) / BLINK_TIME);
  actor.open = ease(actor.open, pose.eye, 0.045, dt);
  face.eye = actor.open * (1 - shut);
  face.happy = pose.happy;
  face.mouth = ease(face.mouth, pose.mouth, 0.05, dt);
  face.smile = ease(face.smile, pose.smile, 0.06, dt);
  face.gazeX = ease(face.gazeX, gaze.x, 0.09, dt);
  face.gazeY = ease(face.gazeY, gaze.y, 0.09, dt);
  face.lean = ease(face.lean, clamp(v.x * 0.04, -0.32, 0.32), 0.1, dt);
  face.wide = ease(face.wide, Math.sqrt(clamp(stretch.wide, 0.7, 1.4)), 0.04, dt);
  face.tall = ease(face.tall, Math.sqrt(clamp(stretch.tall, 0.5, 1.4)), 0.04, dt);
}
