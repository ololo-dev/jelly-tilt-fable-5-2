import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layoutMap } from '../src/view/mapArt.js';
import { bandUnder, crestOf, groundOf, mix, paintAcross, ridgeColour, soilColour, stretchesOf } from '../src/view/mapLand.js';
import { REGIONS, regionOf } from '../src/view/regions.js';
import { SCREENS } from './helpers/mapScreens.js';
import { HEIGHTS, MEADOW, THICKET } from './helpers/mapScreens.js';

test('a colour between two', () => {
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(mix('#102030', '#405060', 0), '#102030');
  assert.equal(mix('#102030', '#405060', 1), '#405060');
});

// Every stretch of a row holds places of its own region only, each inside it.
function checkStretches(layout, row, seen) {
  const stretches = stretchesOf(layout, row);
  assert.equal(stretches[0].from, 0);
  assert.equal(stretches.at(-1).to, layout.width);
  stretches.slice(1).forEach((stretch, i) => assert.equal(stretch.from, stretches[i].to));
  for (const stretch of stretches) {
    for (const index of stretch.places) {
      assert.equal(regionOf(index + 1), stretch.region);
      assert.ok(layout.places[index].x > stretch.from && layout.places[index].x < stretch.to);
      seen.add(index);
    }
  }
}

test('every row is shared out among the regions whose levels stand in it, left to right, with no gap', () => {
  for (const [width, height] of SCREENS) {
    const layout = layoutMap(12, width, height);
    const seen = new Set();
    for (let row = 0; row < layout.rows; row++) checkStretches(layout, row, seen);
    assert.equal(seen.size, 12, `${width}x${height}: every level lies in a stretch`);
  }
});

test('on a wide screen the thicket is the right end of both rows; on a narrow one each region turns a corner', () => {
  const wide = layoutMap(12, 1280, 720);
  assert.deepEqual(stretchesOf(wide, 0).map((stretch) => stretch.region.key), ['meadow', 'thicket']);
  assert.deepEqual(stretchesOf(wide, 1).map((stretch) => stretch.region.key), ['heights', 'thicket']);
  const narrow = layoutMap(12, 375, 667);
  assert.deepEqual([0, 1, 2, 3].map((row) => stretchesOf(narrow, row).map((stretch) => stretch.region.key).join('+')), ['meadow', 'thicket+meadow', 'thicket+heights', 'heights']);
});

test('each region has ground of its own colour, paler with height, over its own earth', () => {
  const grounds = REGIONS.map((region) => ridgeColour(0, 4, region));
  assert.equal(new Set(grounds).size, 3);
  assert.deepEqual(grounds, REGIONS.map((region) => region.tones.grass.toLowerCase()));
  assert.notEqual(ridgeColour(0.5, 4, THICKET), ridgeColour(0, 4, THICKET), 'between two rows lies the haze of the region');
  assert.equal(new Set(REGIONS.map((region) => soilColour(0, 4, region))).size, 3);
  assert.notEqual(soilColour(3, 4, HEIGHTS), soilColour(0, 4, HEIGHTS));
});

test('a band through one region is one colour; through two it turns from one to the other at the border', () => {
  const layout = layoutMap(12, 1280, 720);
  const one = paintAcross('a', layout, [{ region: MEADOW, from: 0, to: 1280 }], (region) => region.tones.grass);
  assert.deepEqual(one, { def: '', fill: MEADOW.tones.grass });
  assert.equal(paintAcross('a', layout, stretchesOf(layoutMap(12, 800, 600), 0), () => '#123456').fill, '#123456');
  const two = paintAcross('b', layout, stretchesOf(layout, 0), (region) => region.tones.grass);
  assert.equal(two.fill, 'url(#b)');
  assert.ok(two.def.startsWith('<linearGradient id="b"') && two.def.includes(MEADOW.tones.grass) && two.def.includes(THICKET.tones.grass));
  const offsets = [...two.def.matchAll(/offset="([\d.]+)"/g)].map((match) => Number(match[1]));
  assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b), 'the stops run left to right');
  assert.ok(offsets.every((offset) => offset >= 0 && offset <= 1));
});

test('the crest of a ridge waves about the ground of its row, and the band under it is closed', () => {
  const layout = layoutMap(12, 375, 667);
  const crest = crestOf(layout, 1);
  assert.equal(crest.length, 15);
  assert.deepEqual([crest[0][0], crest.at(-1)[0]], [0, 375]);
  for (const [, y] of crest) assert.ok(Math.abs(y - groundOf(layout, 1)) <= 0.1 * layout.cell.h + 1e-9);
  assert.deepEqual(crestOf(layout, 1), crest, 'the same every time');
  const d = bandUnder(layout, crest);
  assert.ok(d.startsWith('M0,667.0 L0,') && d.endsWith('L375.0,667.0 Z') && !d.includes('NaN'));
  assert.notEqual(bandUnder(layout, crest, 20), d, 'sunk, it is the earth under the grass');
});
