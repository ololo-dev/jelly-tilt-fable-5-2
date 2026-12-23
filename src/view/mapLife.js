// What grows and who lives in each region, on the map: the same flowers, tall
// plants and creatures as in the levels, standing on the ridges of their own
// region between the places, never behind a level, a light or a signpost. The
// figures themselves are in mapFigures.js; here is where each one stands.

import { hash } from './ink.js';
import { creatureFigure, plantFigure } from './mapFigures.js';

/** How many pixels a metre of plant or creature is on a map with cells of this size. */
export function figureScale(layout) {
  return Math.max(24, Math.min(58, layout.cell.h * 0.23, layout.cell.w * 0.3));
}

/** The height of a crest at x: its wavy top is a row of arcs between the points it runs through. */
export function crestAt(layout, crest, x) {
  const i = Math.min(crest.length - 1, Math.max(1, crest.findIndex(([px]) => px >= x)));
  const [x0, y0] = crest[i - 1];
  const [x2, y2] = crest[i];
  const t = Math.min(1, Math.max(0, (x - x0) / (x2 - x0)));
  return (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * (y2 - 0.05 * layout.cell.h) + t * t * y2;
}

/** How far apart the spots are where something can stand, metres of figure. */
const SPOT = 0.5;

/**
 * Where something can stand in a row: spots a figure apart, in runs, clear of the tokens
 * of the row's places and of whatever else stands there (`avoid`: the signposts).
 * @returns {number[][]} the x of every spot, run by run
 */
export function standingRoom(layout, row, avoid = []) {
  const scale = figureScale(layout);
  const taken = [
    ...layout.places.filter((place) => place.row === row).map((place) => [place.x, layout.token / 2 + 0.2 * scale]),
    ...avoid.map((x) => [x, 0.55 * scale]),
  ];
  const runs = [[]];
  for (let x = 0.4 * scale; x < layout.width - 0.3 * scale; x += SPOT * scale) {
    if (taken.every(([at, clear]) => Math.abs(x - at) > clear)) runs.at(-1).push(x);
    else if (runs.at(-1).length) runs.push([]);
  }
  return runs.filter((run) => run.length);
}

// Which plant grows at a spot: grass, the region's flower or its tall plant, or nothing at all.
function plantFor(region, roll) {
  if (roll < 0.3) return 'grass';
  if (roll < 0.64) return region.plants.flower;
  return roll < 0.92 ? region.plants.tall : null;
}

// Where the creatures of one region stand in a row: in the middle of every other gap with room
// for one and its neighbours; where no gap has that much, in the middle of the widest there is.
function hostsOf(runs, row) {
  const middle = (run) => run[Math.floor(run.length / 2)];
  const roomy = runs.filter((run) => run.length >= 3);
  if (roomy.length) return roomy.filter((run, i) => roomy.length === 1 || (i + row) % 2 === 0).map(middle);
  const widest = runs.reduce((best, run) => (run.length > best.length ? run : best), []);
  return widest.length ? [middle(widest)] : [];
}

// What stands at one spot of a region's ground: a creature where one is at home, a plant a step
// away from the creatures, or nothing.
function figureAt(spot, region, hosts, scale, turns) {
  const { x, y, roll } = spot;
  if (hosts.includes(x)) {
    turns[region.key] = (turns[region.key] ?? 0) + 1;
    const kind = region.creatures[turns[region.key] % region.creatures.length];
    return creatureFigure(kind, x, y, scale, region.tones, roll < 0.5 ? 1 : -1, roll * 3);
  }
  const kind = plantFor(region, roll);
  const clear = hosts.every((host) => Math.abs(host - x) > 0.45 * scale);
  return kind && clear ? plantFigure(kind, x, y, scale, region.tones, roll * 4) : '';
}

/**
 * The life of one row: on each part of its crest the plants and creatures of the region
 * that lies there. Every region has at least one creature in each of its rows, each of
 * its kinds in turn; plants fill the rest, a step away from the creatures.
 * @param {ReturnType<typeof import('./mapLand.js').stretchesOf>} stretches
 * @param {[number, number][]} crest
 * @param {{avoid?: number[], turns?: Record<string, number>}} [more]  where not to stand, and whose turn it
 *   is in each region (kept from row to row, so that every kind of a region is seen)
 */
export function lifeOf(layout, row, stretches, crest, { avoid = [], turns = {} } = {}) {
  const scale = figureScale(layout);
  const runs = standingRoom(layout, row, avoid);
  let out = '';
  for (const { region, from, to } of stretches) {
    const own = runs.map((run) => run.filter((x) => x > from && x <= to)).filter((run) => run.length);
    const hosts = hostsOf(own, row);
    for (const x of own.flat()) {
      const spot = { x, y: crestAt(layout, crest, x) + 1, roll: hash(row * 53 + Math.round(x) * 7 + 5) };
      out += figureAt(spot, region, hosts, scale, turns);
    }
  }
  return out;
}
