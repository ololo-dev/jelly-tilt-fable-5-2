// The map of the world as a picture: ridges of hills stacked up the screen, the
// path that climbs them from the meadow to the summit, and a landmark for every
// level. Everything is worked out from the size of the screen, so a narrow one
// folds the path into more rows instead of shrinking it. Pure: it returns layout
// numbers and SVG markup, and knows nothing of the page.

import { hash, lerp } from './ink.js';
import { PALETTE } from './palette.js';

/** Room kept free above the map for its heading, and around it, CSS pixels. */
const MARGIN = { top: 70, side: 10, bottom: 8 };
/** How high in its row a place stands, in rows: its name, stars and time hang under it. */
const STAND = 0.7;

// A wide screen, or a low one (a phone on its side), has two long rows; a narrow one folds the path more often.
function columnsFor(width, height) {
  if (width >= 1000 || (height < 480 && width >= 540)) return 6;
  return width >= 620 ? 4 : 3;
}

/**
 * Where the levels stand on a screen of this size: rows that run back and forth,
 * the first at the bottom, so the path climbs.
 * @returns {{width: number, height: number, cols: number, rows: number, cell: {w: number, h: number},
 *   places: {x: number, y: number, row: number}[]}}
 */
export function layoutMap(count, width, height) {
  const cols = columnsFor(width, height);
  const rows = Math.ceil(count / cols);
  const cell = { w: (width - 2 * MARGIN.side) / cols, h: (height - MARGIN.top - MARGIN.bottom) / rows };
  const places = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    const along = i % cols;
    const col = row % 2 ? cols - 1 - along : along;
    // Each place stands a little off the grid, the same way every time.
    const sway = Math.sin(col * 1.9 + row * 1.3) * 0.06 * cell.h;
    return {
      x: MARGIN.side + (col + 0.5) * cell.w + (hash(i * 7 + 3) - 0.5) * 0.12 * cell.w,
      y: height - MARGIN.bottom - (row + STAND) * cell.h + sway,
      row,
    };
  });
  return { width, height, cols, rows, cell, places };
}

const at = (n) => n.toFixed(1);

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

/** The colours of the ridges, from the meadow at the bottom to the pale heights. */
const RIDGES = ['#4F8A63', '#5E9A7B', '#79AE98', '#9AC4B4', '#B9D8CC'];

function mix(a, b, t) {
  const channel = (hex, i) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  const blend = (i) => Math.round(lerp(channel(a, i), channel(b, i), t)).toString(16).padStart(2, '0');
  return `#${blend(0)}${blend(1)}${blend(2)}`;
}

/** The colour of the ridge of a row, out of so many rows. */
export function ridgeColour(row, rows) {
  const t = rows > 1 ? (row / (rows - 1)) * (RIDGES.length - 1) : 0;
  const i = Math.min(RIDGES.length - 2, Math.floor(t));
  return mix(RIDGES[i], RIDGES[i + 1], t - i);
}

// Where the ground of a row lies on the screen.
function groundOf(layout, row) {
  return layout.height - MARGIN.bottom - (row + STAND) * layout.cell.h + 0.2 * layout.cell.h;
}

// One ridge: a wavy band running the width of the map. The places of a row stand on the
// ridge of that row; half a row behind it a paler one fills the distance.
function ridge(layout, row) {
  const { width, height, cell } = layout;
  const base = groundOf(layout, row);
  const steps = 14;
  let d = `M0,${at(height)} L0,${at(base)}`;
  for (let i = 1; i <= steps; i++) {
    const x = (i / steps) * width;
    const y = base + Math.sin(i * 1.7 + row * 2.3) * 0.07 * cell.h + (hash(row * 31 + i) - 0.5) * 0.06 * cell.h;
    d += ` Q${at(x - width / steps / 2)},${at(y - 0.05 * cell.h)} ${at(x)},${at(y)}`;
  }
  return `<path class="map-ridge" d="${d} L${at(width)},${at(height)} Z" fill="${ridgeColour(row, layout.rows)}"/>`;
}

// Round trees on a ridge, a few to a row, where no place stands.
function trees(layout, row) {
  const { width, cell } = layout;
  const ground = groundOf(layout, row);
  const colour = mix(ridgeColour(row, layout.rows), PALETTE.ink, 0.22);
  let out = '';
  for (let i = 0; i < 5; i++) {
    const x = (hash(row * 17 + i * 5 + 1) * 0.94 + 0.03) * width;
    const tall = (0.16 + 0.1 * hash(row * 13 + i)) * Math.min(cell.h, 150);
    const y = ground - 0.02 * cell.h;
    out += `<path d="M${at(x)},${at(y + 4)} v${at(-tall)}" stroke="${colour}" stroke-width="2.5" stroke-linecap="round"/>`
      + `<circle cx="${at(x)}" cy="${at(y - tall)}" r="${at(tall * 0.52)}" fill="${colour}"/>`;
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
  return `<path d="M${at(last.x - w / 2)},${at(foot)} L${at(last.x)},${at(top)} L${at(last.x + w / 2)},${at(foot)} Z" fill="#DCEBE4" stroke="${PALETTE.ink}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="M${at(last.x - w * 0.17)},${at(top + h * 0.34)} L${at(last.x)},${at(top)} L${at(last.x + w * 0.17)},${at(top + h * 0.34)} q${at(-w * 0.06)},${at(h * 0.1)} ${at(-w * 0.11)},0 q${at(-w * 0.06)},${at(h * 0.12)} ${at(-w * 0.12)},0 q${at(-w * 0.05)},${at(h * 0.08)} ${at(-w * 0.11)},0 Z" fill="${PALETTE.blob}" stroke="${PALETTE.ink}" stroke-width="2" stroke-linejoin="round"/>`;
}

/**
 * The picture behind the places: sky, sun, ridges far to near, trees and the summit.
 * @param {ReturnType<typeof layoutMap>} layout
 * @returns {string} the inside of an <svg> whose user units are CSS pixels
 */
export function sceneryOf(layout) {
  const { width, height, rows } = layout;
  let out = `<defs><linearGradient id="map-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PALETTE.skyTop}"/><stop offset="1" stop-color="${PALETTE.skyLow}"/></linearGradient>`
    + '<linearGradient id="map-mist-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EEF5F1" stop-opacity="0.82"/><stop offset="0.8" stop-color="#EEF5F1" stop-opacity="0.6"/><stop offset="1" stop-color="#EEF5F1" stop-opacity="0"/></linearGradient></defs>'
    + `<rect width="${at(width)}" height="${at(height)}" fill="url(#map-sky)"/>`
    + `<circle cx="${at(width * 0.2)}" cy="${at(MARGIN.top + 34)}" r="${at(Math.min(width, height) * 0.11)}" fill="${PALETTE.sun}" opacity="0.8"/>`;
  out += summit(layout);
  for (let row = rows - 1; row >= 0; row -= 0.5) out += ridge(layout, row) + (Number.isInteger(row) ? trees(layout, row) : '');
  return out;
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
