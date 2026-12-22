// A walkthrough is a recorded list of what was held, each entry at its own step:
//   { step: 0, hold: 'right' }                 tilt right from step 0
//   { step: 900, hold: 'both' }                charge the bump
//   { step: 1020, hold: 'right' }              let go of the left side: bump, and tilt right again
//   { step: 1500, hold: 'none', split: true }  press split
//   { step: 1900, hold: 'right', gather: true } hold gather while tilting right
// An entry lasts until the next one. Playing it back feeds the world the same
// inputs a player's hands would.

/** @typedef {'none' | 'left' | 'right' | 'both'} Hold */
/** @typedef {{step: number, hold: Hold, split?: boolean, gather?: boolean}[]} Walkthrough */

/** The two sides of the world, for each thing a walkthrough can hold. */
export const HOLDS = Object.freeze({
  none: Object.freeze({ left: false, right: false }),
  left: Object.freeze({ left: true, right: false }),
  right: Object.freeze({ left: false, right: true }),
  both: Object.freeze({ left: true, right: true }),
});

/** What an entry of a walkthrough holds. @returns {import('./world.js').Input} */
export function inputOf(entry) {
  return { ...HOLDS[entry.hold], split: entry.split === true, gather: entry.gather === true };
}

const NOTHING = Object.freeze({ step: 0, hold: 'none' });

/**
 * What the walkthrough holds at a given step: its latest entry at or before that step.
 * @param {Walkthrough} walkthrough  entries in rising order of step
 * @returns {import('./world.js').Input}
 */
export function inputAt(walkthrough, step) {
  let latest = NOTHING;
  for (const entry of walkthrough) {
    if (entry.step > step) break;
    latest = entry;
  }
  return inputOf(latest);
}
