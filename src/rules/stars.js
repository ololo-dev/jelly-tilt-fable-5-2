// The stars of a run: up to three a level. One for finishing, one for eating every
// berry, one for finishing within the level's par time.

/** The three stars, in the order they are shown. */
export const STARS = ['finished', 'berries', 'par'];

/**
 * @param {import('./levels.js').Level} level
 * @param {{finished: boolean, time: number, berries: number}} run  how a run of the level ended
 * @returns {{finished: boolean, berries: boolean, par: boolean, count: number}}
 */
export function starsOf(level, run) {
  const finished = run.finished === true;
  const earned = {
    finished,
    berries: finished && run.berries >= level.berries.length,
    par: finished && run.time <= level.par,
  };
  return { ...earned, count: STARS.filter((star) => earned[star]).length };
}

/** Whether a run is better than another: more stars first, then the shorter time. */
export function isBetter(run, than) {
  if (!than) return true;
  return run.stars !== than.stars ? run.stars > than.stars : run.time < than.time;
}
