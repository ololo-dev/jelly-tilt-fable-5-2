// A walkthrough is a recorded list of what the player did, each at its own step:
//   { step, tilt: 'left' | 'right' | 'level' }   hold that side from this step on
//   { step, bump: n }                             hold both sides for n steps, then let go
//   { step, split: true }                         press split
//   { step, gather: n }                           hold gather for n steps
// It is played back as held keys, through the same rules as the player's.

const TILTS = {
  left: { left: true, right: false },
  right: { left: false, right: true },
  level: { left: false, right: false },
  both: { left: true, right: true },
};

function hold(key, step, steps) {
  return [
    { step, keys: { [key]: true } },
    { step: step + steps, keys: { [key]: false } },
  ];
}

function keyChanges(event) {
  if (event.split) return hold('split', event.step, 1);
  if (event.gather) return hold('gather', event.step, event.gather);
  if (event.tilt) return [{ step: event.step, keys: TILTS[event.tilt] }];
  return [
    { step: event.step, keys: TILTS.both },
    { step: event.step + event.bump, keys: TILTS.level },
  ];
}

/** Turn the recorded events into key changes in step order. */
export function compileWalkthrough(events) {
  return events.flatMap(keyChanges).sort((a, b) => a.step - b.step);
}

/** The keys the walkthrough holds at a step. */
export function heldAt(timeline, step) {
  const held = { left: false, right: false, split: false, gather: false };
  for (const change of timeline) {
    if (change.step > step) break;
    Object.assign(held, change.keys);
  }
  return held;
}
