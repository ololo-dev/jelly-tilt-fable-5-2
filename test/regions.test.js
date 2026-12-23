import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { PALETTE } from '../src/view/palette.js';
import { REGIONS, regionOf } from '../src/view/regions.js';

/** How light a colour is, 0 (black) to 1 (white). */
function lightness(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** How far apart two colours are, 0 to about 1.7. */
function apart(a, b) {
  return Math.hypot(...[1, 3, 5].map((i) => (parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)) / 255));
}

test('three regions of four levels each, in order: meadows, thicket, heights', () => {
  assert.deepEqual(REGIONS.map((region) => region.name), ['Morning Meadows', 'Amber Thicket', 'Frosted Heights']);
  assert.deepEqual(REGIONS.map((region) => region.levels), [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]]);
  assert.deepEqual(LEVELS.map((level) => regionOf(level.id).key), [
    'meadow', 'meadow', 'meadow', 'meadow', 'thicket', 'thicket', 'thicket', 'thicket', 'heights', 'heights', 'heights', 'heights',
  ]);
  assert.equal(regionOf(0).key, 'meadow');
  assert.equal(regionOf(40).key, 'heights', 'a level beyond the last still has a look');
});

test('every region has every tone the drawing asks for, as a colour', () => {
  const asked = Object.keys(REGIONS[0].tones);
  assert.ok(asked.length >= 20);
  for (const region of REGIONS) {
    assert.deepEqual(Object.keys(region.tones).sort(), [...asked].sort(), region.key);
    for (const [name, colour] of Object.entries(region.tones)) assert.match(colour, /^#[0-9A-Fa-f]{6}$/, `${region.key}.${name}`);
  }
});

test('each region has its own ground, sky and light', () => {
  for (const tone of ['skyTop', 'skyLow', 'hillFar', 'hillNear', 'grass', 'grassRim', 'soil', 'soilDeep']) {
    assert.equal(new Set(REGIONS.map((region) => region.tones[tone])).size, 3, tone);
  }
  assert.equal(new Set(REGIONS.map((region) => `${region.light.x},${region.light.y}`)).size, 3, 'the light stands somewhere else in each');
  for (const region of REGIONS) {
    assert.ok(region.light.x > 0 && region.light.x < 1 && region.light.y > 0 && region.light.y < 0.5);
    assert.ok(lightness(region.tones.soil) < 0.3 && lightness(region.tones.skyLow) > 0.7, `${region.key}: dark ground under a light sky`);
    assert.ok(lightness(region.tones.grass) < lightness(region.tones.grassRim), `${region.key}: the rim of the grass catches the light`);
  }
});

test('each region has its own flower and tall plant, and its own company of creatures', () => {
  assert.equal(new Set(REGIONS.map((region) => region.plants.flower)).size, 3);
  assert.equal(new Set(REGIONS.map((region) => region.plants.tall)).size, 3);
  assert.equal(new Set(REGIONS.map((region) => region.creatures.join())).size, 3);
  const all = new Set(REGIONS.flatMap((region) => region.creatures));
  assert.deepEqual([...all].sort(), ['dawdle', 'flit', 'gawp', 'tuck'], 'four kinds in all, each at home somewhere');
  for (const region of REGIONS) assert.equal(new Set(region.creatures).size, 3);
});

test('what only lives in a region cannot be taken for what acts on a blob', () => {
  const acting = [PALETTE.blob, PALETTE.berry, PALETTE.flag, PALETTE.puff, PALETTE.puffSpot, PALETTE.thorn, PALETTE.thornTip];
  for (const region of REGIONS) {
    for (const tone of ['fur', 'furLight', 'wing', 'leaf', 'heart', 'seed']) {
      for (const colour of acting) assert.ok(apart(region.tones[tone], colour) > 0.12, `${region.key}.${tone} is too near ${colour}`);
    }
    // A puffball is a pale dome on dark ground: no creature's body is that pale.
    assert.ok(lightness(region.tones.fur) < 0.55, `${region.key}: fur is a quiet middle tone`);
    assert.ok(lightness(region.tones.leaf) < lightness(PALETTE.puff) - 0.25, `${region.key}: the leaf a tuck hides under is no puffball`);
  }
});
