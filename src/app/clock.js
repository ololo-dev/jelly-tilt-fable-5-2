// The game moves by the clock, in fixed steps. However slowly the page draws,
// the same number of steps is taken per second: fewer pictures, the same distance.

/**
 * @param {number} stepSeconds  length of one fixed step
 * @param {number} maxSteps  most steps handed out at once; time beyond that is dropped
 *   (a page that was asleep does not fast-forward through its nap)
 */
export function makeClock(stepSeconds, maxSteps) {
  let last = null;
  let owed = 0;
  let notBefore = -Infinity;
  return {
    /** How many fixed steps are due now. @param {number} now  seconds on any steady clock */
    stepsDue(now) {
      // A picture that began before the page stood still does not start the clock again.
      if (now < notBefore) return 0;
      if (last === null) last = now;
      owed += Math.max(0, now - last);
      last = now;
      // A hair of slack, so that a frame exactly four steps long is four steps and not three.
      const due = Math.floor(owed / stepSeconds + 1e-6);
      const steps = Math.min(due, maxSteps);
      owed = due > maxSteps ? 0 : Math.max(0, owed - steps * stepSeconds);
      return steps;
    },
    /**
     * Forget the time that passes until the next call: the page was hidden, or stood still.
     * @param {number} [until]  the moment it stood still until, if that is known: on the same clock
     */
    pause(until = -Infinity) {
      last = null;
      notBefore = until;
    },
  };
}
