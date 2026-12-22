// The colours of the island, its sky and Jub.

export const PALETTE = {
  skyTop: '#7cc9cf',
  skyBottom: '#e4f4d4',
  sun: '#fffbe0',
  cloud: '#ffffff',
  rock: ['#35427c', '#2e3a70', '#273263', '#1f2852'], // from the surface down
  moss: '#c4e04a',
  mossShade: '#86b32c',
  bloom: ['#ffb321', '#ffffff', '#ff8fb8'],
  pole: '#fff6d6',
  flag: '#ffb321',
  plum: '#9c2f7c',
  plumLight: '#e36bb4',
  plumDark: '#4d1242',
  blush: '#ff9ac4',
  berry: '#e8344e',
  gate: '#ffb321',
  drum: '#ff6b5e',
  drumSkin: '#fff6d6',
  thorn: '#3a1d4a',
  wood: '#d9a05b',
  woodDark: '#a8703a',
  ink: '#1c2447',
};

/** A repeatable stand-in for chance: the same n always gives the same 0..1. */
export function chance(n) {
  const wave = Math.sin(n * 127.1) * 43758.5453;
  return wave - Math.floor(wave);
}
