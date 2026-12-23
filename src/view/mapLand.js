// The three regions as land on the map. The path runs back and forth, so the levels
// of a region always lie side by side or one row above another: each region is one
// piece of country. Here is where a region lies in a row, the colours of its ground
// and its haze there and the crest of its ridge; mapSky.js has the sky and the sun
// or moon, mapSigns.js the signposts. Pure: numbers and SVG markup, nothing of the page.

import { clamp, hash, lerp } from './ink.js';
import { REGIONS, regionOf } from './regions.js';

/** Room kept free above the map for its heading, and around it, CSS pixels. */
export const MARGIN = { top: 70, side: 10, bottom: 8 };

/** How high in its row a place stands, in rows: its name, stars and time hang under it. */
export const STAND = 0.7;

export const at = (n) => n.toFixed(1);

/** A colour between two, as #rrggbb. */
export function mix(a, b, t) {
  const channel = (hex, i) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  const blend = (i) => Math.round(lerp(channel(a, i), channel(b, i), t)).toString(16).padStart(2, '0');
  return `#${blend(0)}${blend(1)}${blend(2)}`;
}

/** Where the ground of a row lies on the screen: the places of the row stand on it. */
export function groundOf(layout, row) {
  return layout.height - MARGIN.bottom - (row + STAND) * layout.cell.h + 0.2 * layout.cell.h;
}

/**
 * The parts of a row that lie in one region each, left to right. A border between two
 * regions runs half way between the places on either side of it.
 * @returns {{region: import('./regions.js').Region, places: number[], from: number, to: number}[]}
 */
export function stretchesOf(layout, row) {
  const inRow = layout.places.map((place, index) => ({ place, index })).filter(({ place }) => place.row === row);
  inRow.sort((a, b) => a.place.x - b.place.x);
  const stretches = [];
  for (const { place, index } of inRow) {
    const region = regionOf(index + 1);
    const last = stretches.at(-1);
    if (last?.region === region) {
      last.places.push(index);
      continue;
    }
    if (last) last.to = (layout.places[last.places.at(-1)].x + place.x) / 2;
    stretches.push({ region, places: [index], from: last ? last.to : 0, to: layout.width });
  }
  return stretches;
}

// How far up the map a row lies: 0 at the bottom, 1 at the top.
function depthOf(row, rows) {
  return rows > 1 ? Math.floor(row) / (rows - 1) : 0;
}

/**
 * The colour of a region's ground on the ridge of a row: its own grass, paler with
 * height. A ridge between two rows is the haze of the region behind the row below.
 */
export function ridgeColour(row, rows, region = REGIONS[0]) {
  const depth = depthOf(row, rows);
  const { tones } = region;
  if (Number.isInteger(row)) return mix(tones.grass, tones.hillNear, 0.5 * depth);
  return mix(tones.hillNear, tones.hillFar, 0.35 + 0.65 * depth);
}

/** The earth under the grass of a ridge: the region's own soil, paler with height too. */
export function soilColour(row, rows, region) {
  return mix(mix(region.tones.soil, region.tones.grass, 0.25), region.tones.hillNear, 0.38 * depthOf(row, rows));
}

/**
 * A paint for something that runs the width of the map through several regions: one
 * colour where there is one region, a gradient that turns at the borders otherwise.
 * @param {(region: import('./regions.js').Region) => string} colourOf
 * @returns {{def: string, fill: string}} what to put in <defs>, and what to fill with
 */
export function paintAcross(id, layout, stretches, colourOf) {
  if (stretches.length === 1) return { def: '', fill: colourOf(stretches[0].region) };
  const soft = 0.16 * layout.cell.w;
  const stop = (x, region) => `<stop offset="${(clamp(x, 0, layout.width) / layout.width).toFixed(3)}" stop-color="${colourOf(region)}"/>`;
  const stops = stretches.map((stretch) => stop(stretch.from + soft, stretch.region) + stop(stretch.to - soft, stretch.region)).join('');
  return {
    def: `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${at(layout.width)}" y2="0">${stops}</linearGradient>`,
    fill: `url(#${id})`,
  };
}

/** How many bends the crest of a ridge has across the map. */
const BENDS = 14;

/**
 * The crest of a ridge: the points its wavy top runs through, left to right.
 * @returns {[number, number][]}
 */
export function crestOf(layout, row) {
  const { width, cell } = layout;
  const base = groundOf(layout, row);
  const crest = [[0, base]];
  for (let i = 1; i <= BENDS; i++) {
    const y = base + Math.sin(i * 1.7 + row * 2.3) * 0.07 * cell.h + (hash(Math.round(row * 31) + i) - 0.5) * 0.06 * cell.h;
    crest.push([(i / BENDS) * width, y]);
  }
  return crest;
}

/** A band from a crest (sunk by `drop` pixels) down to the foot of the map, as path data. */
export function bandUnder(layout, crest, drop = 0) {
  const { width, height, cell } = layout;
  let d = `M0,${at(height)} L0,${at(crest[0][1] + drop)}`;
  for (const [x, y] of crest.slice(1)) d += ` Q${at(x - width / BENDS / 2)},${at(y + drop - 0.05 * cell.h)} ${at(x)},${at(y + drop)}`;
  return `${d} L${at(width)},${at(height)} Z`;
}
