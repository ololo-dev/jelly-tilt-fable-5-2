// Dollop's acting: which face goes with what the blob is doing, eased from pose
// to pose so that nothing snaps. The poses are the whole vocabulary; the body
// itself is acted by the physics.

import { DT } from '../rules/constants.js';
import { centreOf, isGrounded, restRadiusOf, velocityOf } from '../rules/softbody.js';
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
  // Pressed flat under a roof: a grimace. Just born of a split: all eyes. Just joined: a hug.
  squeeze: { eye: 0.55, mouth: 0.1, smile: -0.7, happy: 0 },
  pop: { eye: 1.45, mouth: 0.8, smile: 0.1, happy: 0 },
  hug: { eye: 0, mouth: 0.3, smile: 1, happy: 1 },
  // Left waiting: the eyes sink half shut.
  doze: { eye: 0.3, mouth: 0.05, smile: 0.35, happy: 0 },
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

/** A blob that has waited this long starts to doze, seconds; each one a little later than the last. */
const DOZE_AFTER = 5;
/** How long the surprise of being born lasts, and the hug after a gather, seconds. */
const POP_TIME = 0.55;
const HUG_TIME = 0.6;
/** A blob looks at a berry this near, and at another blob this near, metres. */
const SEES = { berry: 3.5, blob: 4 };

/**
 * @param {number} seed  blobs with different seeds blink, look about and react at different moments
 * @param {boolean} [born]  true for a blob that has just burst out of another
 */
export function makeActor(seed = 0, born = false) {
  return {
    /** How quick this one is to change its face: singles do not all react as one. */
    quick: 0.65 + 0.9 * hash(seed + 3.1),
    pop: born ? POP_TIME * (0.7 + 0.6 * hash(seed + 1.3)) : 0,
    hug: 0,
    /** Seconds it has been waiting, and whether it is pressed flat. */
    idle: 0,
    squeezed: false,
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

/** Blobs have joined: the one that is left shuts its eyes and smiles. */
export function hugActor(actor) {
  actor.hug = HUG_TIME;
}

/** A berry was eaten: shut the eyes and enjoy it for a moment. */
export function feedActor(actor) {
  actor.yum = YUM_TIME;
}

// The first thing on this list that is true decides the face.
const MOODS = [
  ['wince', (actor) => actor.wince > 0],
  ['pop', (actor) => actor.pop > 0],
  ['yum', (actor) => actor.yum > 0],
  ['hug', (actor) => actor.hug > 0],
  ['brace', (actor, world) => world.charge > 0],
  ['air', (actor, world, blob) => blob.airSteps * DT > 0.06],
  ['reach', (actor, world) => world.gathering],
  ['fast', (actor, world, blob, speed) => speed > FAST],
  ['squeeze', (actor) => actor.squeezed],
  ['doze', (actor) => actor.idle > DOZE_AFTER + 4 * hash(actor.blinks % 7)],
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

// The nearest of some points to a blob, if one is within reach: which way it lies, on the screen.
function towards(points, from, reach, tilt) {
  let best = null;
  let nearest = reach;
  for (const point of points) {
    const far = Math.hypot(point.x - from.x, point.y - from.y);
    if (far > 0.01 && far < nearest) [best, nearest] = [point, far];
  }
  if (!best) return null;
  const way = onScreen({ x: (best.x - from.x) / nearest, y: (best.y - from.y) / nearest }, tilt);
  return { x: 0.85 * way.x, y: 0.85 * way.y };
}

// What a blob that is not going anywhere looks at: a berry nearby, now and then another blob, or just about.
function idleGaze(actor, world, blob) {
  const c = centreOf(blob);
  const berry = towards(world.berries.filter((one) => !one.eaten), c, SEES.berry, world.tilt);
  if (berry) return berry;
  const curious = noise(actor.time * 0.2, 5) > 0;
  const other = curious ? towards(world.blobs.filter((one) => one !== blob).map(centreOf), c, SEES.blob, world.tilt) : null;
  return other ?? { x: 0.8 * noise(actor.time * 0.45, 1), y: 0.35 * noise(actor.time * 0.3, 2) };
}

// Where the eyes look: ahead when moving, up while charging, at something worth it when idle.
function gazeFor(actor, world, blob, v, speed) {
  if (world.charge > 0) return { x: 0, y: -0.9 };
  if (speed < 0.6) return idleGaze(actor, world, blob);
  return { x: v.x / (speed + 2), y: v.y / (speed + 2) };
}

// What has been happening to the blob lately: is it pressed flat, has it been waiting?
function takeStock(actor, world, blob, speed, stretch, dt) {
  actor.squeezed = isGrounded(blob) && stretch.tall < 0.8 && stretch.wide > 1.12;
  const waiting = speed < 0.15 && world.charge === 0 && !world.finished;
  actor.idle = waiting ? actor.idle + dt : 0;
  for (const timer of ['wince', 'yum', 'pop', 'hug']) actor[timer] = Math.max(0, actor[timer] - dt);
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
  updateBlink(actor, dt);
  const v = onScreen(velocityOf(blob), world.tilt);
  const speed = Math.hypot(v.x, v.y);
  const stretch = stretchOf(blob, world.tilt);
  takeStock(actor, world, blob, speed, stretch, dt);
  const pose = POSES[moodOf(actor, world, blob, speed)];
  const gaze = gazeFor(actor, world, blob, v, speed);
  const { face, quick } = actor;
  const shut = Math.sin((Math.PI * actor.blink) / BLINK_TIME);
  actor.open = ease(actor.open, pose.eye, 0.045 * quick, dt);
  face.eye = actor.open * (1 - shut);
  face.happy = pose.happy;
  face.mouth = ease(face.mouth, pose.mouth, 0.05 * quick, dt);
  face.smile = ease(face.smile, pose.smile, 0.06 * quick, dt);
  face.gazeX = ease(face.gazeX, gaze.x, 0.09 * quick, dt);
  face.gazeY = ease(face.gazeY, gaze.y, 0.09 * quick, dt);
  face.lean = ease(face.lean, clamp(v.x * 0.04, -0.32, 0.32), 0.1, dt);
  face.wide = ease(face.wide, Math.sqrt(clamp(stretch.wide, 0.7, 1.4)), 0.04, dt);
  face.tall = ease(face.tall, Math.sqrt(clamp(stretch.tall, 0.5, 1.4)), 0.04, dt);
}
