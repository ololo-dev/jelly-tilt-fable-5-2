// The plants and creatures of the regions as small figures for the map: a few
// strokes each, in the tones of their region, as markup for the map's picture.

import { at, mix } from './mapLand.js';
import { PALETTE } from './palette.js';

const INK = PALETTE.ink;

const n = (value) => String(Math.round(value * 1000) / 1000);

const dot = (x, y, r, fill, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${more}/>`;

const line = (d, stroke, width = 0.05) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="0.03" stroke-linejoin="round"/>`;

/** The plants, each `tall` metres high: (stem colour, tones) -> markup. Up is -y here, as on the page. */
const PLANTS = {
  grass: (stem) => line('M0,0 Q-0.02,-0.14 -0.09,-0.24 M0,0 Q0.01,-0.18 0.03,-0.3 M0,0 Q0.04,-0.12 0.12,-0.2', stem),
  // Five round petals around a yolk.
  daisy: (stem, tones) => line('M0,0 Q0.03,-0.2 0,-0.4', stem)
    + [0, 1, 2, 3, 4].map((i) => dot(0.07 * Math.cos(i * 1.257), -0.4 + 0.07 * Math.sin(i * 1.257), 0.05, tones.petal)).join('')
    + dot(0, -0.4, 0.04, tones.heart),
  // A reed: a long leaf and a seed head.
  reed: (stem, tones) => line('M0,0 Q0.04,-0.4 0.1,-0.8 M0.01,-0.1 Q0.14,-0.3 0.24,-0.42', stem)
    + `<ellipse cx="0.09" cy="-0.72" rx="0.045" ry="0.12" fill="${tones.seed}" transform="rotate(7 0.09 -0.72)"/>`,
  // A bell hanging from a bowed stem.
  bell: (stem, tones) => line('M0,0 Q0,-0.36 0.14,-0.42', stem)
    + shape('M0.07,-0.42 Q0.06,-0.26 0.14,-0.25 Q0.22,-0.26 0.21,-0.42 Z', tones.petal) + dot(0.14, -0.24, 0.022, tones.heart),
  // A fern: leaflets on both sides of an arched stalk.
  fern: (stem, tones) => line(`M0,0 Q0.02,-0.4 0.12,-0.78${[1, 2, 3, 4, 5].map((i) => ` M${n(0.02 * i)},${n(-0.13 * i)} l${n(-0.17 + 0.022 * i)},-0.05 M${n(0.02 * i)},${n(-0.13 * i)} l${n(0.17 - 0.022 * i)},-0.07`).join('')}`, stem)
    + dot(0.12, -0.78, 0.035, tones.seed),
  // A frost star on a short stem: six thin points.
  star: (stem, tones) => line('M0,0 Q-0.02,-0.2 0,-0.38', stem)
    + line([0, 1, 2].map((i) => `M${n(0.1 * Math.cos(i * 1.047))},${n(-0.38 + 0.1 * Math.sin(i * 1.047))} L${n(-0.1 * Math.cos(i * 1.047))},${n(-0.38 - 0.1 * Math.sin(i * 1.047))}`).join(' '), tones.petal, 0.04)
    + dot(0, -0.38, 0.03, tones.heart),
  // A bare sprig with frost beads at its ends.
  sprig: (stem, tones) => line('M0,0 Q0.02,-0.4 0,-0.8 M0.01,-0.4 l-0.14,-0.16 M0.01,-0.58 l0.13,-0.15', stem)
    + dot(0, -0.8, 0.04, tones.seed) + dot(-0.13, -0.56, 0.032, tones.seed) + dot(0.14, -0.73, 0.032, tones.seed),
};

const eye = (x, y, r) => dot(x, y, r, PALETTE.eye, ` stroke="${INK}" stroke-width="0.025"`) + dot(x + r * 0.3, y, r * 0.5, INK);

/** The creatures, looking right: tones -> markup. */
const CREATURES = {
  // A round burrower with a leaf for a roof.
  tuck: (tones) => shape('M-0.2,0 A0.2,0.2 0 0 1 0.2,0 Z', tones.fur) + eye(-0.075, -0.11, 0.05) + eye(0.075, -0.11, 0.05)
    + shape('M-0.24,-0.2 Q0,-0.38 0.27,-0.23 Q0.02,-0.17 -0.24,-0.2 Z', tones.leaf),
  // A small flier, drawn on the wing.
  flit: (tones) => shape('M-0.03,-0.13 Q-0.28,-0.42 -0.2,-0.12 Z', tones.wing) + shape('M0.03,-0.13 Q0.26,-0.42 0.2,-0.12 Z', tones.wing)
    + `<ellipse cx="0" cy="-0.1" rx="0.1" ry="0.075" fill="${tones.fur}" stroke="${INK}" stroke-width="0.03"/>` + eye(0.05, -0.12, 0.034),
  // Two legs, a round body, a long neck and one big eye.
  gawp: (tones) => line('M-0.06,-0.26 L-0.08,0 M0.06,-0.26 L0.09,0', INK, 0.03)
    + `<ellipse cx="0" cy="-0.36" rx="0.15" ry="0.13" fill="${tones.fur}" stroke="${INK}" stroke-width="0.03"/>`
    + line('M0.06,-0.46 Q0.02,-0.66 0.2,-0.68', INK, 0.03) + dot(0.2, -0.74, 0.11, tones.furLight, ` stroke="${INK}" stroke-width="0.03"`) + eye(0.22, -0.74, 0.075),
  // A house on a soft foot, eyes on stalks.
  dawdle: (tones) => `<ellipse cx="0.04" cy="-0.035" rx="0.26" ry="0.04" fill="${tones.furLight}" stroke="${INK}" stroke-width="0.03"/>`
    + line('M0.2,-0.06 L0.23,-0.19 M0.27,-0.06 L0.3,-0.19', INK, 0.03) + dot(0.23, -0.19, 0.022, INK) + dot(0.3, -0.19, 0.022, INK)
    + dot(-0.04, -0.2, 0.17, tones.fur, ` stroke="${INK}" stroke-width="0.03"`) + line('M0.04,-0.17 A0.09,0.09 0 1 0 -0.05,-0.11', INK, 0.03),
};

/** How far above the ground a creature of a kind is drawn on the map, metres: the flier hovers. */
const HOVER = { flit: 0.5 };

/** A plant as a figure on the map, its foot at (x, y), `scale` pixels to the metre. */
export function plantFigure(kind, x, y, scale, tones, delay = 0) {
  const stem = mix(tones.grass, INK, 0.3);
  return `<g transform="translate(${at(x)},${at(y)}) scale(${n(scale)})"><g class="map-plant" data-kind="${kind}" style="animation-delay:${n(-delay)}s">${PLANTS[kind](stem, tones)}</g></g>`;
}

/** A creature as a figure on the map, standing at (x, y) and looking the way of `facing`. */
export function creatureFigure(kind, x, y, scale, tones, facing = 1, delay = 0) {
  const lift = (HOVER[kind] ?? 0) * scale;
  return `<g transform="translate(${at(x)},${at(y - lift)}) scale(${n(scale * facing)},${n(scale)})"><g class="map-creature" data-kind="${kind}" style="animation-delay:${n(-delay)}s">${CREATURES[kind](tones)}</g></g>`;
}
