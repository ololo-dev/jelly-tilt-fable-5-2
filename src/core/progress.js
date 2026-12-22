// Stars and what is kept of the player's runs: for each finished level,
// the most stars earned on it and the best time. A level is open when the
// one before it has been finished.
//
//   progress: { [level id]: { stars: 0..3, best: seconds or null } }

import { clockSeconds } from './world.js';

/** The three stars of a run: finishing, eating every berry, finishing inside the par time. */
export function starsFor(world) {
  const finish = world.finished;
  return {
    finish,
    berries: finish && world.eaten === world.berries.length,
    par: finish && clockSeconds(world) <= world.level.par,
  };
}

export function countStars(stars) {
  return Number(stars.finish) + Number(stars.berries) + Number(stars.par);
}

/**
 * Progress with one more finished level in it. `run` is { stars, time } of
 * the player's own run; without one the level counts as seen to the flag
 * and nothing is earned on it.
 */
export function record(progress, levelId, run = { stars: 0, time: null }) {
  const old = progress[levelId] ?? { stars: 0, best: null };
  const times = [old.best, run.time].filter((time) => time !== null);
  const best = times.length > 0 ? Math.min(...times) : null;
  return { ...progress, [levelId]: { stars: Math.max(old.stars, run.stars), best } };
}

/** Whether the level at `index` may be played: the first always, the others after the one before. */
export function isOpen(progress, levels, index) {
  if (index === 0) return true;
  return index < levels.length && levels[index - 1].id in progress;
}

function wellFormed(entry) {
  return Boolean(entry) && Number.isInteger(entry.stars) && (entry.best === null || Number.isFinite(entry.best));
}

/** Progress from the text it was kept as; nothing from text that is not progress. */
export function readProgress(text) {
  try {
    return Object.fromEntries(Object.entries(JSON.parse(text)).filter(([, entry]) => wellFormed(entry)));
  } catch {
    return {};
  }
}
