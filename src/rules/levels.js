// Levels are data: each is described in a file of its own in src/levels, and this
// module turns such a description into the level the world plays. A new level is a
// new file and a line in the list below.

import level1 from '../levels/level1.js';
import level2 from '../levels/level2.js';
import level3 from '../levels/level3.js';
import level4 from '../levels/level4.js';
import level5 from '../levels/level5.js';
import level6 from '../levels/level6.js';
import level7 from '../levels/level7.js';
import level8 from '../levels/level8.js';
import level9 from '../levels/level9.js';
import level10 from '../levels/level10.js';
import level11 from '../levels/level11.js';
import level12 from '../levels/level12.js';
import { heightAt, makeTerrain } from './terrain.js';
import { kindsIn } from './things.js';

/**
 * A level as its file describes it. Points are [x, y] in metres.
 * @typedef {object} LevelData
 * @property {string} name
 * @property {number} par  seconds: a run within it earns the third star
 * @property {number[][][]} ground  strips of ground, left to right; a gap between two is a pit
 * @property {number[][][]} [rocks]  closed outlines of solid rock: overhangs, roofs
 * @property {number} start  the blob starts resting on the ground at this x
 * @property {number} flag  the flag stands on the ground at this x
 * @property {number[][]} berries  each [x, height above the ground]
 * @property {{kind: string}[]} [things]  each with its kind, its place and its own numbers
 * @property {import('./walkthrough.js').Walkthrough} walkthrough  the recorded demo run
 */

/**
 * @typedef {object} Level
 * @property {number} id
 * @property {string} name
 * @property {number} par  seconds
 * @property {import('./terrain.js').Terrain} terrain
 * @property {number} startX
 * @property {{x: number, y: number}} flag  foot of the flag pole
 * @property {{x: number, y: number}[]} berries
 * @property {{kind: string}[]} things  as the level file places them
 * @property {string[]} kinds  the kinds of thing in the level
 * @property {import('./walkthrough.js').Walkthrough} walkthrough
 */

const toPoints = (pairs) => pairs.map(([x, y]) => ({ x, y }));

/** @param {LevelData} data @param {number} id @returns {Level} */
export function makeLevel(data, id) {
  const terrain = makeTerrain(data.ground.map(toPoints), (data.rocks ?? []).map(toPoints));
  const onGround = (x, above = 0) => ({ x, y: heightAt(terrain, x) + above });
  return {
    id,
    name: data.name,
    par: data.par,
    terrain,
    startX: data.start,
    flag: onGround(data.flag),
    berries: data.berries.map(([x, above]) => onGround(x, above)),
    things: data.things ?? [],
    kinds: kindsIn(data.things ?? []),
    walkthrough: data.walkthrough,
  };
}

/** Every level, in the order they open. */
export const LEVELS = [
  level1, level2, level3, level4, level5, level6, level7, level8, level9, level10, level11, level12,
].map((data, i) => makeLevel(data, i + 1));
