// Wall time in, fixed steps out. A page that draws slowly gets more steps
// for each picture, so the game covers the same distance in a second.

const MOST_CATCH_UP_SECONDS = 1; // a longer gap (a sleeping tab) is not replayed

export function createStepClock(stepSeconds) {
  let last = null;
  let owed = 0;
  return {
    /** How many steps the world must take now that the page's clock reads `nowMs`. */
    stepsDue(nowMs) {
      const elapsed = last === null ? 0 : (nowMs - last) / 1000;
      last = nowMs;
      owed += Math.min(MOST_CATCH_UP_SECONDS, Math.max(0, elapsed));
      const steps = Math.floor(owed / stepSeconds + 1e-9);
      owed -= steps * stepSeconds;
      return steps;
    },
    /** Forget the time that passed, when the page was hidden. */
    rest() {
      last = null;
    },
  };
}
