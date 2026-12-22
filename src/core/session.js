// What the page and the `play:` command both drive: the levels in order,
// each of which can be started again and played by its own walkthrough,
// and the progress made through them.

import { STEP_RATE } from './constants.js';
import { countStars, isOpen, record, starsFor } from './progress.js';
import { kindsIn } from './things/index.js';
import { compileWalkthrough, heldAt } from './walkthrough.js';
import { clockSeconds, createWorld, NO_KEYS, stepWorld } from './world.js';

const PLAY_LIMIT_STEPS = 180 * STEP_RATE; // give up on a walkthrough after three minutes
const DEMO_PAUSE_STEPS = 4 * STEP_RATE; // the demo shows a finished level this long, then goes on

function enter(session, index) {
  session.index = index;
  session.level = session.levels[index];
  session.world = createWorld(session.level);
  session.timeline = compileWalkthrough(session.level.walkthrough);
  session.demo = false;
  session.helped = false; // whether the demo played any of this run
  session.paused = 0;
}

/**
 * `keys` are what went into the last step, the player's or the
 * walkthrough's. `progress` is what the player has earned so far.
 */
export function createSession(levels, progress = {}) {
  const session = { levels, progress, keys: NO_KEYS };
  enter(session, 0);
  return session;
}

/** Start a level from its beginning, in the player's hands, if it is open. */
export function openLevel(session, index) {
  const open = isOpen(session.progress, session.levels, index);
  if (open) enter(session, index);
  return open;
}

/** Start the level again, in the player's hands. */
export function restart(session) {
  enter(session, session.index);
}

/** Go on to the next level once this one is finished. Says whether it did. */
export function goOn(session) {
  return session.world.finished && openLevel(session, session.index + 1);
}

/** Start the level again and let its walkthrough play it. */
export function startDemo(session) {
  restart(session);
  session.demo = true;
  session.helped = true;
}

/** Hand the world back to the player, as it is. */
export function stopDemo(session) {
  session.demo = false;
}

function anyKey(held) {
  return held.left || held.right || held.split || held.gather;
}

/** The demo rests on a finished level for a moment, then plays the next one. */
function demoGoesOn(session) {
  if (!session.demo || !session.world.finished) return;
  session.paused += 1;
  if (session.paused >= DEMO_PAUSE_STEPS && goOn(session)) startDemo(session);
}

/** How a level went: what `play:` prints and the page shows at the flag. */
export function result(world) {
  return {
    level: world.level.id,
    name: world.level.name,
    finished: world.finished,
    time: Math.round(clockSeconds(world) * 1000) / 1000,
    bumps: world.bumps,
    berries: world.eaten,
    of: world.berries.length,
    arrived: world.arrived,
    things: kindsIn(world.level),
    stars: countStars(starsFor(world)),
  };
}

/** A finished level opens the next; only a run of the player's own earns stars and a time. */
function keep(session) {
  const { stars, time } = result(session.world);
  session.progress = record(session.progress, session.level.id, session.helped ? undefined : { stars, time });
}

/** One fixed step. In demo mode any key from the player takes the world back. */
export function stepSession(session, held) {
  if (anyKey(held)) stopDemo(session);
  demoGoesOn(session);
  session.keys = session.demo ? heldAt(session.timeline, session.world.steps) : held;
  const wasFinished = session.world.finished;
  stepWorld(session.world, session.keys);
  if (session.world.finished && !wasFinished) keep(session);
}

/** Play a level's walkthrough to the end and report how it went. */
export function playWalkthrough(level) {
  const session = createSession([level]);
  startDemo(session);
  for (let step = 0; step < PLAY_LIMIT_STEPS && !session.world.finished; step++) stepSession(session, NO_KEYS);
  return result(session.world);
}
