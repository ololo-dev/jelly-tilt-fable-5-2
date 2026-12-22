// A raft: a platform that moves.
// { kind: 'platform', x, y, width, height, to: [x, y], seconds, rest, rim }
//
// A solid box that glides from where it is placed to `to` in `seconds`,
// rests there for `rest` seconds and glides back, for ever. With a `rim`
// it is a tray: a wall that high stands on each end of it. It carries
// what stands on it by friction, and pushes what is in its way.

import { STEP_RATE, STEP_SECONDS } from '../constants.js';

/** How far along its way the raft is at a step, 0 to 1, easing in and out of each end. */
function along(raft, step) {
  const glide = raft.seconds * STEP_RATE;
  const leg = glide + raft.rest * STEP_RATE;
  const at = step % (2 * leg);
  const gone = Math.min(1, (at < leg ? at : at - leg) / glide);
  const eased = gone * gone * (3 - 2 * gone);
  return at < leg ? eased : 1 - eased;
}

/** The boxes a raft is made of, each placed from the raft's own corner. */
function partsOf(spec) {
  const deck = { dx: 0, dy: 0, width: spec.width, height: spec.height };
  if (!spec.rim) return [deck];
  const wall = { dy: spec.height, width: spec.height, height: spec.rim };
  return [deck, { ...wall, dx: 0 }, { ...wall, dx: spec.width - spec.height }];
}

function moveTo(raft, x, y) {
  const speed = { vx: (x - raft.x) / STEP_SECONDS, vy: (y - raft.y) / STEP_SECONDS };
  Object.assign(raft, { x, y });
  for (const part of raft.parts) Object.assign(part, { x: x + part.dx, y: y + part.dy }, speed);
}

export const platform = {
  place(spec, terrain) {
    const raft = { ...spec, from: [spec.x, spec.y], parts: partsOf(spec) };
    moveTo(raft, spec.x, spec.y);
    terrain.boxes.push(...raft.parts);
    return raft;
  },
  act(raft, world) {
    const share = along(raft, world.steps + 1);
    moveTo(raft, raft.from[0] + (raft.to[0] - raft.from[0]) * share, raft.from[1] + (raft.to[1] - raft.from[1]) * share);
  },
};
