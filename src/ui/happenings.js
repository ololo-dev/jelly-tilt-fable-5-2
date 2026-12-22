// What happened in the world during a step, read off by comparing it with a
// note taken just before: landings, bumps, berries, splits, gathers, losses
// and arrivals. The moods of the blobs and the sounds both go by this list.
// It only reads the world: the rules know nothing of it.

import { blobCentre } from '../core/blob.js';
import { gravityFor } from '../core/lean.js';

const COUNTED = ['bumps', 'eaten', 'lost', 'arrived', 'steps'];

/** A note of the world as it stands, to compare with after a step. */
function takeNote(world) {
  const note = { finished: world.finished, pull: gravityFor(world.lean), blobs: new Map() };
  for (const name of COUNTED) note[name] = world[name];
  for (const blob of world.blobs) note.blobs.set(blob, { grounded: blob.grounded, size: blob.size, centre: blobCentre(blob) });
  return note;
}

/** How fast a blob was falling, m/s: its speed along the pull of gravity. Rolling on the level is no fall. */
function fallSpeed(centre, pull) {
  return (centre.vx * pull.x + centre.vy * pull.y) / Math.hypot(pull.x, pull.y);
}

/** What one blob did since the note: [{ kind, blob, ... }]. `ate` says a berry went during the step. */
function blobHappenings(before, blob, ate, pull) {
  if (!before) return [{ kind: 'split', blob }];
  const events = [];
  if (blob.grounded && !before.grounded) events.push({ kind: 'land', blob, speed: fallSpeed(before.centre, pull) });
  if (blob.size > before.size) events.push({ kind: ate ? 'berry' : 'gather', blob });
  if (blob.size < before.size) events.push({ kind: 'sting', blob });
  return events;
}

/** What the world as a whole did since the note. */
function worldHappenings(note, world) {
  const events = [];
  if (world.bumps > note.bumps) events.push({ kind: 'bump', strength: world.jolt.strength });
  if (world.lost > note.lost) events.push({ kind: 'lost' });
  if (world.arrived > note.arrived) events.push({ kind: 'home' });
  if (world.finished && !note.finished) events.push({ kind: 'flag' });
  return events;
}

/** Everything that happened between the note and now, in no particular order. */
function happenings(note, world) {
  if (world.steps < note.steps) return note.finished ? [] : [{ kind: 'lost' }]; // the demo went on, or the last one fell and the level began again
  const ate = world.eaten > note.eaten;
  return [...world.blobs.flatMap((blob) => blobHappenings(note.blobs.get(blob), blob, ate, note.pull)), ...worldHappenings(note, world)];
}

/**
 * Take a step and say what happened in it: [{ kind, blob?, speed?, strength? }],
 * kind being land, berry, gather, split, sting, bump, lost, home or flag.
 * `worldNow()` gives the world as it stands: a step may leave another in its place.
 */
export function witness(worldNow, step) {
  const note = takeNote(worldNow());
  step();
  return happenings(note, worldNow());
}

/** How fast the fastest blob on the ground is going, m/s: what the rumble of rolling follows. */
export function rollingSpeed(world) {
  let fastest = 0;
  for (const blob of world.blobs) {
    const centre = blobCentre(blob);
    if (blob.grounded) fastest = Math.max(fastest, Math.hypot(centre.vx, centre.vy));
  }
  return fastest;
}
