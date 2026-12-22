// How each blob feels: what just happened to it, what it is doing and how
// long it has waited. Every blob has a mood of its own with its own timing,
// so singles do not all react as one. Only the picture reads this.

import { blobArea, blobCentre } from '../core/blob.js';
import { chance } from './render/palette.js';

const LASTS = { sting: 0.7, berry: 0.6, gather: 0.7, split: 0.6, land: 0.4 }; // seconds a reaction shows
const REACTIONS = Object.keys(LASTS); // when two still show, the first of these wins
const LATE = 0.14; // seconds: each blob reacts up to this much later than the quickest
const HARD_LANDING = 2.5; // m/s: a softer landing does not make a face
const SQUEEZED = 0.9; // how round it still is: 1 is a circle, a blob at rest is 0.96
const LEANS = { tilt: 0.6, after: 0.4 }; // the world tilted this far and the blob stuck this long: it is pushing
const AIRBORNE = 0.12; // seconds off the ground before it counts as flying
const SLOW = 0.4; // m/s: slower than this, on the ground, is waiting
const LOOKS_ROUND_AFTER = 2.5; // seconds of waiting
const DOZES_AFTER = 7;
const BRACES_LATE = 0.35; // of a full charge: the slowest blob braces this late
const BLINK = { every: 3.4, for: 0.13 };
const SEES = 4; // metres: a berry nearer than this is looked at
const JIGGLE = { kick: 0.14, stiff: 140, damp: 9, most: 0.12 }; // the face is jelly too: it lags and swings back

export function createMoods() {
  return { of: new WeakMap(), born: 0 };
}

/** The mood of a blob, begun when it is first met. `quirk`, 0 to 1, is what makes it itself. */
function moodOf(moods, blob, seconds) {
  if (!moods.of.has(blob)) {
    const nth = moods.born++;
    moods.of.set(blob, { nth, quirk: chance(nth + 3), at: {}, airSince: null, stillSince: seconds, seen: seconds, speed: null, jiggle: { x: 0, y: 0, vx: 0, vy: 0 } });
  }
  return moods.of.get(blob);
}

/** The face lags behind a change of speed and swings back, a spring of its own. */
function jiggle(mood, centre, dt) {
  const j = mood.jiggle;
  const before = mood.speed ?? centre;
  for (const axis of ['x', 'y']) {
    const speed = `v${axis}`;
    j[speed] -= (centre[speed] - before[speed]) * JIGGLE.kick;
    j[speed] += (-JIGGLE.stiff * j[axis] - JIGGLE.damp * j[speed]) * dt;
    j[axis] = Math.max(-JIGGLE.most, Math.min(JIGGLE.most, j[axis] + j[speed] * dt));
  }
}

/** Keep up with what a blob is doing now: in the air, still, how its speed changed. */
function attend(mood, blob, seconds) {
  const centre = blobCentre(blob);
  mood.airSince = blob.grounded ? null : (mood.airSince ?? seconds);
  if (!blob.grounded || Math.hypot(centre.vx, centre.vy) > SLOW) mood.stillSince = seconds;
  jiggle(mood, centre, Math.min(0.05, seconds - mood.seen));
  mood.speed = { vx: centre.vx, vy: centre.vy };
  mood.seen = seconds;
}

/**
 * Take in what happened (the events of `happenings`) and what every blob is
 * doing, at `seconds` on the picture's clock.
 */
export function feel(moods, world, events, seconds) {
  for (const event of events) {
    if (!event.blob || !(event.kind in LASTS)) continue;
    if (event.kind === 'land' && event.speed < HARD_LANDING) continue;
    const mood = moodOf(moods, event.blob, seconds);
    mood.at[event.kind] = seconds + mood.quirk * LATE;
  }
  for (const blob of world.blobs) attend(moodOf(moods, blob, seconds), blob, seconds);
}

/** How round the outline is: 1 for a circle, less the more it is squashed out of shape. */
function roundness(blob) {
  let around = 0;
  blob.points.forEach((point, i) => {
    const next = blob.points[(i + 1) % blob.points.length];
    around += Math.hypot(next.x - point.x, next.y - point.y);
  });
  return (4 * Math.PI * blobArea(blob)) / (around * around);
}

/** What a blob shows: a reaction that has not worn off, or else what it is doing. */
function feeling(mood, blob, world, seconds) {
  if (world.charge > BRACES_LATE * mood.quirk && blob.grounded) return 'brace';
  const reaction = REACTIONS.find((kind) => seconds >= mood.at[kind] && seconds - mood.at[kind] < LASTS[kind]);
  if (reaction) return reaction;
  if (roundness(blob) < SQUEEZED) return 'squeezed';
  if (mood.airSince !== null && seconds - mood.airSince > AIRBORNE) return 'fly';
  const waited = seconds - mood.stillSince;
  if (waited > LEANS.after && Math.abs(world.lean) > LEANS.tilt) return 'push';
  if (waited > DOZES_AFTER + 4 * mood.quirk) return 'doze';
  return waited > LOOKS_ROUND_AFTER + mood.quirk ? 'look' : 'roll';
}

/** The nearest berry still there, if one is near enough to be seen: the way to it, about 1 long. */
function berryInSight(world, centre) {
  let nearest = null;
  for (const berry of world.berries) {
    const away = Math.hypot(berry.x - centre.x, berry.y - centre.y);
    if (!berry.eaten && away < (nearest?.away ?? SEES)) nearest = { away, x: (berry.x - centre.x) / away, y: (berry.y - centre.y) / away };
  }
  return nearest;
}

/** Where a blob looks, in the level's own directions: a berry, around, down, or the way it is going. */
function gaze(mood, kind, world, centre, seconds) {
  if (kind === 'look') return { x: Math.sin(seconds * (0.7 + mood.quirk) + mood.nth), y: 0.3 * Math.sin(seconds * 1.3 + mood.nth) };
  if (kind === 'doze') return { x: 0, y: -0.7 };
  if (kind === 'push') return { x: Math.sign(world.lean), y: 0 };
  return berryInSight(world, centre) ?? { x: Math.max(-1, Math.min(1, centre.vx / 4)), y: Math.max(-1, Math.min(1, centre.vy / 4)) };
}

/**
 * The face a blob shows now: { kind, gaze, blink, jiggle, nth }. `kind` is
 * one of brace, sting, berry, gather, split, land, squeezed, fly, push, doze, look, roll.
 */
export function faceOf(moods, blob, world, seconds) {
  const mood = moodOf(moods, blob, seconds);
  const kind = feeling(mood, blob, world, seconds);
  const every = BLINK.every * (0.7 + 0.6 * mood.quirk);
  return {
    kind,
    gaze: gaze(mood, kind, world, blobCentre(blob), seconds),
    blink: (seconds + mood.nth * 1.3) % every < BLINK.for,
    jiggle: { x: mood.jiggle.x, y: mood.jiggle.y },
    nth: mood.nth,
  };
}
