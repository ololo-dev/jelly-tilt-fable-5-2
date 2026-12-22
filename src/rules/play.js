// Plays a recording of a level under the rules alone: no page, no clock, no drawing.
// A walkthrough is the recording a level file carries; a player's run is another.

import { DT } from './constants.js';
import { starsOf } from './stars.js';
import { inputAt } from './walkthrough.js';
import { makeWorld, stepWorld, timeOf } from './world.js';

/** A recording that has not finished the level after this long has failed, seconds. */
export const GIVE_UP_AFTER = 180;

/**
 * How a run of a level ended.
 * @typedef {{level: number, name: string, finished: boolean, time: number, bumps: number,
 *   berries: number, of: number, arrived: number, things: string[], stars: number}} Result
 */

/**
 * Play a recording from the start of a level to its end, or until time is up.
 * @param {import('./levels.js').Level} level
 * @param {import('./walkthrough.js').Walkthrough} recording
 * @returns {Result}
 */
export function playRecording(level, recording, giveUpAfter = GIVE_UP_AFTER) {
  const world = makeWorld(level);
  const limit = giveUpAfter / DT;
  for (let step = 0; !world.finished && step < limit; step++) {
    stepWorld(world, inputAt(recording, world.steps));
  }
  return resultOf(world);
}

/** How the run of a world ended, or stands. @returns {Result} */
export function resultOf(world) {
  const { level } = world;
  const run = { finished: world.finished, time: Math.round(timeOf(world) * 1000) / 1000, berries: world.eaten };
  return {
    level: level.id,
    name: level.name,
    finished: run.finished,
    time: run.time,
    bumps: world.bumps,
    berries: run.berries,
    of: world.berries.length,
    arrived: world.arrived,
    things: level.kinds,
    stars: starsOf(level, run).count,
  };
}

/** Play the walkthrough a level carries. @param {import('./levels.js').Level} level */
export function playWalkthrough(level, giveUpAfter = GIVE_UP_AFTER) {
  return playRecording(level, level.walkthrough, giveUpAfter);
}
