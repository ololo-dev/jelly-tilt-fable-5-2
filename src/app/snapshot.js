// What the running game looks like from outside, as plain values: for the browser
// checks and the captures. Nothing in the game reads it.

import { centreOf, isGrounded, velocityOf } from '../rules/softbody.js';
import { leftOf, timeOf } from '../rules/world.js';
import { livingOf } from '../view/renderer.js';

function describe(blob) {
  const c = centreOf(blob);
  const v = velocityOf(blob);
  return { id: blob.id, size: blob.size, x: c.x, y: c.y, vx: v.x, vy: v.y, grounded: isGrounded(blob) };
}

// The world of the open level.
function worldOf(world) {
  return {
    steps: world.steps,
    time: timeOf(world),
    tilt: world.tilt,
    charge: world.charge,
    bumps: world.bumps,
    finished: world.finished,
    eaten: world.eaten,
    arrived: world.arrived,
    left: leftOf(world),
  };
}

// The first blob, for checks that follow one, and its outline.
function leadOf(world, blobs) {
  const lead = world.blobs[0];
  return {
    ...(blobs[0] ?? { x: null, y: null, vx: 0, vy: 0, grounded: false, size: 0 }),
    outline: lead ? Array.from({ length: lead.n }, (_, i) => [lead.x[i], lead.y[i]]) : [],
  };
}

/**
 * @param {ReturnType<import('./session.js').makeSession>} session
 * @param {object} view  the picture of the open level
 * @param {{now: string, here: number}} screens
 * @param {{audio: {snapshot: () => object}, pause: {byHand: boolean}}} sound
 */
export function snapshotOf(session, view, screens, sound) {
  const { world } = session;
  const blobs = world.blobs.map(describe);
  return {
    mode: session.mode,
    screen: screens.now,
    here: screens.here + 1,
    opened: session.opened,
    stars: session.result?.stars ?? null,
    counted: session.result?.counted ?? null,
    progress: session.progress,
    level: session.level.id,
    ...worldOf(world),
    pointed: view.pointed,
    living: livingOf(view),
    paused: sound.pause.byHand,
    sound: sound.audio.snapshot(),
    blobs,
    ...leadOf(world, blobs),
  };
}
