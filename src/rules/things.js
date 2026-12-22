// The things a level can hold besides ground and berries. Each kind is a rule of
// its own in src/rules/things; a level file places one with an entry that names
// its kind, its place and its own numbers. A new kind adds a module and a line
// here; a new place for one adds nothing but the entry.

import { gate } from './things/gate.js';
import { puffball } from './things/puffball.js';
import { thorns } from './things/thorns.js';
import { wind } from './things/wind.js';

/**
 * A kind of thing: `place` makes the thing from its entry in a level file;
 * `before` acts before the blobs move in a step (pushes), `after` once they have
 * moved (touches). Either may be left out.
 */
export const KINDS = { puffball, wind, thorns, gate };

/** Place every thing of the world's level. */
export function placeThings(world) {
  return world.level.things.map((spec) => KINDS[spec.kind].place(spec, world));
}

/** Let every thing act at one of the two moments of a step. @param {'before' | 'after'} moment */
export function actThings(world, moment) {
  for (const thing of world.things) KINDS[thing.kind][moment]?.(thing, world);
}

/** The kinds of thing a level has, each named once, in the order they first appear. */
export function kindsIn(specs) {
  return [...new Set(specs.map((spec) => spec.kind))];
}
