// The things that stand in a level besides ground, stones and berries. A
// level places one the way it places a berry: { kind, its place, its own
// numbers }. A kind is a rule, kept in a file of its own:
//
//   place(spec, terrain) -> the thing as it is in play
//   act(thing, world)       what it does to the world, once every step
//
// A new kind is a new file and a line here; a new place for one is a line
// in a level.

import { bouncer } from './bouncer.js';
import { platform } from './platform.js';
import { thorns } from './thorns.js';
import { wind } from './wind.js';

const KINDS = { bouncer, wind, thorns, platform };

/** Put the things of a level into play. */
export function placeThings(level, terrain) {
  return (level.things ?? []).map((spec) => KINDS[spec.kind].place(spec, terrain));
}

/** Let every thing act on the world for one step. */
export function actThings(world) {
  for (const thing of world.things) KINDS[thing.kind].act(thing, world);
}

/** The kinds of thing a level has, each named once, in the order they are met. */
export function kindsIn(level) {
  return [...new Set((level.things ?? []).map((spec) => spec.kind))];
}
