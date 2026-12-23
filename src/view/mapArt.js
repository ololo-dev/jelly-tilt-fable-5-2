// The map of the world as a picture: ridges of hills stacked up the screen, the
// path that climbs them from the meadow to the summit, and a landmark for every
// level. The three regions lie on it as three pieces of country, each with its own
// ground, light, plants and creatures (mapLand.js, mapLife.js). Everything is worked
// out from the size of the screen, so a narrow one folds the path into more rows
// instead of shrinking it. Pure: it returns layout numbers and SVG markup, and knows
// nothing of the page.

import { hash } from './ink.js';
import { MARGIN, STAND, at, bandUnder, crestOf, groundOf, mix, paintAcross, ridgeColour, soilColour, stretchesOf } from './mapLand.js';
import { lifeOf } from './mapLife.js';
import { signMarkup, signOf } from './mapSigns.js';
import { lightMarkup, lightOf, skyOf } from './mapSky.js';
import { PALETTE } from './palette.js';
import { REGIONS } from './regions.js';

/** A place's name, stars and time hang this far under its token, CSS pixels: kept on the screen. */
const HANGS = 74;

// A wide screen, or a low one (a phone on its side), has two long rows; a narrow one folds the path more often.
function columnsFor(width, height) {
  if (width >= 1000 || (height < 480 && width >= 540)) return 6;
  return width >= 620 ? 4 : 3;
}

/**
 * Where the levels stand on a screen of this size: rows that run back and forth,
 * the first at the bottom, so the path climbs.
 * @returns {{width: number, height: number, cols: number, rows: number, cell: {w: number, h: number},
 *   token: number, places: {x: number, y: number, row: number}[]}}
 */
export function layoutMap(count, width, height) {
  const cols = columnsFor(width, height);
  const rows = Math.ceil(count / cols);
  const cell = { w: (width - 2 * MARGIN.side) / cols, h: (height - MARGIN.top - MARGIN.bottom) / rows };
  // A level's token: as big as its cell lets it be, with room for its name under it.
  const token = Math.max(40, Math.min(84, cell.w * 0.5, cell.h * 0.4));
  const lowest = height - token / 2 - HANGS;
  const places = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    const along = i % cols;
    const col = row % 2 ? cols - 1 - along : along;
    // Each place stands a little off the grid, the same way every time.
    const sway = Math.sin(col * 1.9 + row * 1.3) * 0.06 * cell.h;
    return {
      x: MARGIN.side + (col + 0.5) * cell.w + (hash(i * 7 + 3) - 0.5) * 0.12 * cell.w,
      y: Math.min(lowest, height - MARGIN.bottom - (row + STAND) * cell.h + sway),
      row,
    };
  });
  return { width, height, cols, rows, cell, token, places };
}

/**
 * The stretch of path from each place to the next, as SVG path data: a smooth line
 * through all the places, cut at each of them.
 * @returns {string[]} one stretch for each place but the last
 */
export function pathStretches(places) {
  const point = (i) => places[Math.min(places.length - 1, Math.max(0, i))];
  return places.slice(0, -1).map((from, i) => {
    const to = places[i + 1];
    const before = point(i - 1);
    const after = point(i + 2);
    const c1 = { x: from.x + (to.x - before.x) / 6, y: from.y + (to.y - before.y) / 6 };
    const c2 = { x: to.x - (after.x - from.x) / 6, y: to.y - (after.y - from.y) / 6 };
    return `M${at(from.x)},${at(from.y)} C${at(c1.x)},${at(c1.y)} ${at(c2.x)},${at(c2.y)} ${at(to.x)},${at(to.y)}`;
  });
}

export { ridgeColour };

// One ridge: a wavy band running the width of the map, in the ground of the regions it runs
// through. The places of a row stand on the ridge of that row: grass on top, the region's
// earth under it. Half a row behind it the haze of the same regions fills the distance.
function ridge(layout, row, defs, life) {
  const { rows } = layout;
  const stretches = stretchesOf(layout, Math.floor(row));
  const crest = crestOf(layout, row);
  const top = paintAcross(`map-land-${row * 2}`, layout, stretches, (region) => ridgeColour(row, rows, region));
  defs.push(top.def);
  let out = `<path class="map-ridge" d="${bandUnder(layout, crest)}" fill="${top.fill}"/>`;
  if (!Number.isInteger(row)) return out;
  const soil = paintAcross(`map-soil-${row}`, layout, stretches, (region) => soilColour(row, rows, region));
  defs.push(soil.def);
  out += `<path class="map-soil" d="${bandUnder(layout, crest, 0.3 * layout.cell.h)}" fill="${soil.fill}"/>`;
  const avoid = life.signs.filter((sign) => sign.row === row).map((sign) => sign.x);
  return out + trees(layout, row, stretches) + lifeOf(layout, row, stretches, crest, { avoid, turns: life.turns });
}

/** The far trees of each region: a round crown, two crowns grown together, a pointed fir. */
const TREES = {
  meadow: (x, y, tall, colour) => `<circle cx="${at(x)}" cy="${at(y - tall)}" r="${at(tall * 0.52)}" fill="${colour}"/>`,
  thicket: (x, y, tall, colour) => `<circle cx="${at(x - tall * 0.2)}" cy="${at(y - tall * 0.9)}" r="${at(tall * 0.42)}" fill="${colour}"/><circle cx="${at(x + tall * 0.24)}" cy="${at(y - tall * 1.08)}" r="${at(tall * 0.34)}" fill="${colour}"/>`,
  heights: (x, y, tall, colour) => `<path d="M${at(x - tall * 0.4)},${at(y - tall * 0.35)} L${at(x)},${at(y - tall * 1.6)} L${at(x + tall * 0.4)},${at(y - tall * 0.35)} Z" fill="${colour}"/>`,
};

// Trees on a ridge, a few to a row, each of the kind that grows in the region it stands in.
function trees(layout, row, stretches) {
  const { width, cell } = layout;
  const ground = groundOf(layout, row);
  let out = '';
  for (let i = 0; i < 5; i++) {
    const x = (hash(row * 17 + i * 5 + 1) * 0.94 + 0.03) * width;
    const { region } = stretches.find((stretch) => x <= stretch.to);
    const colour = mix(ridgeColour(row, layout.rows, region), PALETTE.ink, 0.22);
    const tall = (0.16 + 0.1 * hash(row * 13 + i)) * Math.min(cell.h, 150);
    const y = ground - 0.02 * cell.h;
    out += `<path d="M${at(x)},${at(y + 4)} v${at(-tall)}" stroke="${colour}" stroke-width="2.5" stroke-linecap="round"/>${TREES[region.key](x, y, tall, colour)}`;
  }
  return out;
}

// The summit behind the last place: a peak with a cap of jam.
function summit(layout) {
  const last = layout.places.at(-1);
  const w = Math.min(layout.cell.w * 0.95, 170);
  const h = Math.min(layout.cell.h * 0.62, 150);
  const foot = last.y + layout.cell.h * 0.22;
  const top = foot - h;
  return `<path d="M${at(last.x - w / 2)},${at(foot)} L${at(last.x)},${at(top)} L${at(last.x + w / 2)},${at(foot)} Z" fill="${REGIONS.at(-1).tones.grassRim}" stroke="${PALETTE.ink}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="M${at(last.x - w * 0.17)},${at(top + h * 0.34)} L${at(last.x)},${at(top)} L${at(last.x + w * 0.17)},${at(top + h * 0.34)} q${at(-w * 0.06)},${at(h * 0.1)} ${at(-w * 0.11)},0 q${at(-w * 0.06)},${at(h * 0.12)} ${at(-w * 0.12)},0 q${at(-w * 0.05)},${at(h * 0.08)} ${at(-w * 0.11)},0 Z" fill="${PALETTE.blob}" stroke="${PALETTE.ink}" stroke-width="2" stroke-linejoin="round"/>`;
}

const MIST = '<linearGradient id="map-mist-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EEF5F1" stop-opacity="0.6"/><stop offset="0.8" stop-color="#EEF5F1" stop-opacity="0.45"/><stop offset="1" stop-color="#EEF5F1" stop-opacity="0"/></linearGradient>';

/**
 * The picture behind the places: the sky of the regions in the top row, the light of each
 * region, the summit, and ridges far to near with their trees, plants and creatures.
 * @param {ReturnType<typeof layoutMap>} layout
 * @returns {string} the inside of an <svg> whose user units are CSS pixels
 */
export function sceneryOf(layout) {
  const sky = skyOf(layout);
  const lights = REGIONS.map((region) => lightOf(layout, region));
  const defs = [sky.defs, MIST];
  const life = { signs: REGIONS.map((region) => signOf(layout, region)), turns: {} };
  let land = lights.filter((light) => light.sky).map(lightMarkup).join('') + summit(layout);
  for (let row = layout.rows - 1; row >= 0; row -= 0.5) {
    // A light that is not in the sky stands low in the haze behind its own row.
    if (Number.isInteger(row)) land += lights.filter((light) => !light.sky && light.row === row).map(lightMarkup).join('');
    land += ridge(layout, row, defs, life);
  }
  return `<defs>${defs.join('')}</defs>${sky.markup}${land}`;
}

/** The signposts of the regions: they stand on the path, so they are drawn after it. */
export function signpostsOf(layout) {
  return REGIONS.map((region) => signMarkup(layout, signOf(layout, region))).join('');
}

/** The drawings a place can wear: what stands at that level, 48 units square. */
const LANDMARKS = {
  meadow: '<path d="M24 40V22" class="mark-line"/><circle cx="24" cy="16" r="5" class="mark-warm"/><circle cx="17" cy="19" r="4" class="mark-light"/><circle cx="31" cy="19" r="4" class="mark-light"/><circle cx="20" cy="11" r="4" class="mark-light"/><circle cx="28" cy="11" r="4" class="mark-light"/><path d="M24 34c-5-1-8-4-9-8M24 30c4-1 7-3 8-7" class="mark-line"/>',
  burrow: '<path d="M6 40V22c0-9 8-15 18-15s18 6 18 15v18z" class="mark-dark"/><path d="M16 40V28c0-4 3-7 8-7s8 3 8 7v12z" class="mark-hole"/>',
  puffball: '<path d="M6 34c0-14 8-22 18-22s18 8 18 22c-9 3-27 3-36 0z" class="mark-light"/><circle cx="17" cy="24" r="3.5" class="mark-spot"/><circle cx="28" cy="19" r="4.5" class="mark-spot"/><circle cx="33" cy="29" r="2.5" class="mark-spot"/>',
  wind: '<path d="M6 18h22c5 0 7-3 7-6s-3-5-6-5-5 2-5 4M6 27h30c4 0 6 3 6 6s-2 5-5 5-5-2-5-4M10 36h12" class="mark-air"/>',
  thorns: '<path d="M4 40 11 14l6 26zM15 40l8-32 8 32zM30 40l7-25 7 25z" class="mark-dark"/><path d="M9.5 20 11 14l1.5 6zM21.5 14 23 8l1.5 6zM35.5 20 37 15l1.5 5z" class="mark-tip"/>',
  gate: '<path d="M16 42V8h16v34z" class="mark-stone"/><path d="M13 8h22v6H13z" class="mark-warm"/><circle cx="24" cy="22" r="2.6" class="mark-warm"/><circle cx="24" cy="30" r="2.6" class="mark-warm"/>',
  summit: '<path d="M4 42 24 8l20 34z" class="mark-light"/><path d="M17 20 24 8l7 12c-2 3-4 3-5 0-1 4-3 4-4 0-1 3-3 3-5 0z" class="mark-jam"/>',
};

/** Which landmark stands for a level: its new thing, or what its ground is like. */
export function landmarkOf(level, isLast) {
  if (isLast) return 'summit';
  if (level.kinds.length) return level.kinds[0];
  return level.terrain.rocks.length ? 'burrow' : 'meadow';
}

/** The landmark as the inside of an <svg viewBox="0 0 48 48">. */
export function landmarkArt(name) {
  return LANDMARKS[name];
}
