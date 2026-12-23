// The regions of the world. The levels fall into them by fours, in order: a region is
// a rule of the picture, not of the play. Each has its own light, sky, ground, plants
// and creatures; the blob and the things keep their colours everywhere, so what acts
// on a blob looks the same in every region. What only lives there keeps out of their
// way: fur is a quiet middle tone, never the pale cream of a puffball, the jam of a
// blob or a berry, or the yellow of the flag and the gate's plate.

import { PALETTE } from './palette.js';

/**
 * @typedef {object} Region
 * @property {string} key
 * @property {string} name
 * @property {Record<string, string>} tones  the colours of sky, hills, ground and plants
 * @property {{x: number, y: number}} light  where the sun or the moon stands, in parts of the screen
 * @property {{flower: string, tall: string}} plants  which flower and which tall plant grow here, besides grass
 * @property {string[]} creatures  the kinds of animal that live here
 * @property {number[]} levels  the numbers of its levels, in order
 */

/** @type {Region[]} */
export const REGIONS = [
  {
    key: 'meadow',
    name: 'Morning Meadows',
    // A low morning sun from the upper left: warm light, cool teal ground.
    tones: {
      skyTop: PALETTE.skyTop, skyLow: PALETTE.skyLow, sun: PALETTE.sun, cloud: PALETTE.cloud,
      hillFar: PALETTE.hillFar, hillMid: PALETTE.hillMid, hillNear: PALETTE.hillNear,
      grass: PALETTE.grass, grassRim: PALETTE.grassRim, soil: PALETTE.soil, soilDeep: PALETTE.soilDeep, soilLit: PALETTE.soilLit, cave: PALETTE.cave,
      petal: '#FBF4DF', heart: '#F2C14E', seed: '#8A6A47',
      fur: '#8C6A4F', furLight: '#C9B48F', wing: '#C4D8C9', leaf: '#6FA372',
    },
    light: { x: 0.2, y: 0.18 },
    plants: { flower: 'daisy', tall: 'reed' },
    creatures: ['tuck', 'gawp', 'dawdle'],
  },
  {
    key: 'thicket',
    name: 'Amber Thicket',
    // Late afternoon: the sun low on the right, amber air, plum-brown earth under olive grass.
    tones: {
      skyTop: '#F4C489', skyLow: '#FDEBC8', sun: '#FFF3CF', cloud: '#FFE6BF',
      hillFar: '#E6B78E', hillMid: '#D39C7A', hillNear: '#BA8069',
      grass: '#5C5B2D', grassRim: '#A9A04A', soil: '#4B2F3B', soilDeep: '#38212C', soilLit: '#6C4652', cave: '#8C6B67',
      petal: '#C3A6E0', heart: '#5C3D7A', seed: '#6E7A2E',
      fur: '#465672', furLight: '#93A2BC', wing: '#D2BEE6', leaf: '#8E8A3C',
    },
    light: { x: 0.8, y: 0.3 },
    plants: { flower: 'bell', tall: 'fern' },
    creatures: ['flit', 'gawp', 'dawdle'],
  },
  {
    key: 'heights',
    name: 'Frosted Heights',
    // A cold clear dawn high up: a pale moon still out, blue-violet rock, frost on the grass.
    tones: {
      skyTop: '#A9BEEC', skyLow: '#F4DFE8', sun: '#FBFAFF', cloud: '#F3F0FA',
      hillFar: '#B9C2EA', hillMid: '#9DA8DA', hillNear: '#828EC8',
      grass: '#4F6FA0', grassRim: '#DCEBF6', soil: '#2B325B', soilDeep: '#1E2445', soilLit: '#414C82', cave: '#6470A6',
      petal: '#F6FBFF', heart: '#7FB2E0', seed: '#C9D8F2',
      fur: '#6C7FBF', furLight: '#A9B8E2', wing: '#CFDBF5', leaf: '#8FA9D6',
    },
    light: { x: 0.72, y: 0.15 },
    plants: { flower: 'star', tall: 'sprig' },
    creatures: ['tuck', 'flit', 'gawp'],
  },
];

/** How many levels a region holds. */
const LEVELS_A_REGION = 4;

REGIONS.forEach((region, i) => {
  region.levels = Array.from({ length: LEVELS_A_REGION }, (_, k) => i * LEVELS_A_REGION + k + 1);
});

/** The region a level lies in, by its number. @returns {Region} */
export function regionOf(levelId) {
  return REGIONS[Math.min(REGIONS.length - 1, Math.max(0, Math.floor((levelId - 1) / LEVELS_A_REGION)))];
}
