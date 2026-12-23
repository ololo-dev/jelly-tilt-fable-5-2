// The sky of the map: one stretch of light for each region, and its sun or moon
// standing over its country.

import { clamp, lerp } from './ink.js';
import { MARGIN, at, groundOf, paintAcross, stretchesOf } from './mapLand.js';
import { homesOf, signOf } from './mapSigns.js';

// Half way between each two neighbouring places of a stretch: where there is room between the tokens.
function gapsOf(layout, stretch) {
  return stretch.places.slice(1).map((index, k) => (layout.places[stretch.places[k]].x + layout.places[index].x) / 2);
}

/**
 * Where the light of a region stands: in the sky when the region reaches the top row,
 * otherwise low in its own haze, between two of its places and clear of its signpost.
 * @returns {{region: import('./regions.js').Region, x: number, y: number, r: number, row: number, sky: boolean}}
 */
export function lightOf(layout, region) {
  const homes = homesOf(layout, region);
  const top = homes.at(-1);
  const { light } = region;
  if (top.row === layout.rows - 1) {
    const r = Math.min(layout.width, layout.height) * 0.11;
    const x = lerp(top.stretch.from, top.stretch.to, light.x);
    return { region, x: clamp(x, r * 0.6, layout.width - r * 0.6), y: MARGIN.top + 34, r, row: top.row, sky: true };
  }
  const home = homes.reduce((best, one) => (one.stretch.places.length >= best.stretch.places.length ? one : best));
  const wish = lerp(home.stretch.from, home.stretch.to, light.x);
  const sign = signOf(layout, region);
  const gaps = gapsOf(layout, home.stretch).filter((x) => sign.row !== home.row || Math.abs(x - sign.x) > 1);
  const x = gaps.length ? gaps.reduce((best, one) => (Math.abs(one - wish) < Math.abs(best - wish) ? one : best)) : wish;
  const r = Math.min(0.15 * layout.cell.h, 0.2 * layout.cell.w);
  return { region, x, y: groundOf(layout, home.row) - 0.36 * layout.cell.h, r, row: home.row, sky: false };
}

/** The light of a region as a picture: a disc in its halo; the moon of the heights has its seas. */
export function lightMarkup(light) {
  const { x, y, r, region } = light;
  const { sun, skyTop } = region.tones;
  const halo = [[1.9, 0.22], [1.4, 0.34]].map(([size, alpha]) => `<circle cx="${at(x)}" cy="${at(y)}" r="${at(r * size)}" fill="${sun}" opacity="${alpha}"/>`).join('');
  const seas = region.key !== 'heights' ? '' : [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.16], [0.3, -0.35, 0.1]]
    .map(([dx, dy, size]) => `<circle cx="${at(x + dx * r)}" cy="${at(y + dy * r)}" r="${at(r * size)}" fill="${skyTop}" opacity="0.5"/>`).join('');
  return `<g class="map-light" data-region="${region.key}">${halo}<circle cx="${at(x)}" cy="${at(y)}" r="${at(r)}" fill="${sun}"/>${seas}</g>`;
}

/**
 * The sky over the map: over each part of the top row the sky of the region that lies
 * there, its own colour above and its own glow toward the hills.
 * @returns {{defs: string, markup: string}}
 */
export function skyOf(layout) {
  const top = stretchesOf(layout, layout.rows - 1);
  const high = paintAcross('map-sky', layout, top, (region) => region.tones.skyTop);
  const low = paintAcross('map-sky-low', layout, top, (region) => region.tones.skyLow);
  const size = `width="${at(layout.width)}" height="${at(layout.height)}"`;
  // A plain sky still goes through a gradient of one colour, so the picture is built one way.
  const plain = (id, fill) => `<linearGradient id="${id}"><stop offset="0" stop-color="${fill}"/></linearGradient>`;
  return {
    defs: (high.def || plain('map-sky', high.fill)) + (low.def || plain('map-sky-low', low.fill))
      + '<linearGradient id="map-sky-rise" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient>'
      + `<mask id="map-sky-glow"><rect ${size} fill="url(#map-sky-rise)"/></mask>`,
    markup: `<rect ${size} fill="url(#map-sky)"/><rect ${size} fill="url(#map-sky-low)" mask="url(#map-sky-glow)"/>`,
  };
}
