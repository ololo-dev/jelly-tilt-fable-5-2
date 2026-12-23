// The signposts of the map: one for each region, standing on its ground where no
// level stands, with the region's name on its board.

import { clamp } from './ink.js';
import { at, groundOf, mix, stretchesOf } from './mapLand.js';
import { PALETTE } from './palette.js';

/** The rows a region has places in, each with the part of the row that is its own. */
export function homesOf(layout, region) {
  const homes = [];
  for (let row = 0; row < layout.rows; row++) {
    const stretch = stretchesOf(layout, row).find((one) => one.region === region);
    if (stretch) homes.push({ row, stretch });
  }
  return homes;
}

/**
 * Where the signpost of a region is planted: between its first place and the place
 * next to that one in the same row, on the path.
 * @returns {{region: import('./regions.js').Region, x: number, y: number, row: number, room: number}}
 */
export function signOf(layout, region) {
  const first = region.levels[0] - 1;
  const here = layout.places[first];
  const before = layout.places[first - 1];
  const beside = before?.row === here.row ? before : layout.places[first + 1];
  return {
    region,
    x: (here.x + beside.x) / 2,
    y: (here.y + beside.y) / 2,
    row: here.row,
    room: Math.abs(here.x - beside.x) - layout.token - 8,
  };
}

/**
 * The signpost of a region: a post on the path with a board that says its name, in two
 * lines, as wide as the room between the tokens lets it be.
 */
export function signMarkup(layout, sign) {
  const { region, x, y } = sign;
  const lines = region.name.split(' ');
  const size = clamp(sign.room / 4.9, 8.5, 13);
  const w = clamp(sign.room, 46, 8.2 * size);
  const h = lines.length * size * 1.12 + 7;
  const foot = groundOf(layout, sign.row) + 3;
  const text = lines.map((line, i) => `<text x="${at(x)}" y="${at(y - h / 2 + 3.5 + size * (0.84 + 1.12 * i))}" font-size="${at(size)}">${line}</text>`).join('');
  return `<g class="map-sign" data-region="${region.key}">`
    + `<path d="M${at(x)},${at(foot)} V${at(y)}" stroke="${PALETTE.ink}" stroke-width="3.5" stroke-linecap="round"/>`
    + `<rect x="${at(x - w / 2)}" y="${at(y - h / 2)}" width="${at(w)}" height="${at(h)}" rx="5" fill="${mix(region.tones.sun, region.tones.skyLow, 0.5)}" stroke="${PALETTE.ink}" stroke-width="2"/>`
    + `${text}</g>`;
}
