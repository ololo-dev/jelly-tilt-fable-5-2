// What a player has done in the world: for every level finished, the best run. The
// levels open in order: a level is open when the one before it has been finished.
// Nothing here knows where progress is kept; src/app/store.js keeps it.

import { isBetter } from './stars.js';

/**
 * @typedef {{stars: number, time: number | null}} Best  the best run of a level; a level
 *   only seen finished in demo mode has no stars and no time
 * @typedef {{levels: Record<string, Best>}} Progress
 */

/** @returns {Progress} */
export function emptyProgress() {
  return { levels: {} };
}

/**
 * Progress after a run of the player's own that reached the flag: the run is kept if it
 * is the best of its level so far.
 * @param {{level: number, stars: number, time: number}} result
 * @returns {Progress}
 */
export function recordRun(progress, result) {
  const run = { stars: result.stars, time: result.time };
  const before = progress.levels[result.level];
  if (before && before.time !== null && !isBetter(run, before)) return progress;
  return { ...progress, levels: { ...progress.levels, [result.level]: run } };
}

/** Progress after a level was finished in demo mode: it counts as passed, and earns nothing. */
export function markPassed(progress, level) {
  if (progress.levels[level]) return progress;
  return { ...progress, levels: { ...progress.levels, [level]: { stars: 0, time: null } } };
}

/** How many levels are open, out of `total`: level 1, and each level after a finished one. */
export function openedCount(progress, total) {
  let opened = 1;
  while (opened < total && progress.levels[opened]) opened++;
  return opened;
}

/** All the stars earned, over every level. */
export function totalStars(progress) {
  return Object.values(progress.levels).reduce((sum, best) => sum + best.stars, 0);
}

function isBest(value) {
  const time = value?.time;
  return Number.isInteger(value?.stars) && value.stars >= 0 && value.stars <= 3 && (time === null || (Number.isFinite(time) && time >= 0));
}

/**
 * Progress from what was kept, whatever state it is in: anything that is not a level's
 * best run is dropped.
 * @param {unknown} kept
 * @returns {Progress}
 */
export function readProgress(kept) {
  const progress = emptyProgress();
  for (const [level, best] of Object.entries(kept?.levels ?? {})) {
    if (isBest(best)) progress.levels[level] = { stars: best.stars, time: best.time };
  }
  return progress;
}
