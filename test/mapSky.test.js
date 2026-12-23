import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layoutMap } from '../src/view/mapArt.js';
import { stretchesOf } from '../src/view/mapLand.js';
import { signOf } from '../src/view/mapSigns.js';
import { lightMarkup, lightOf, skyOf } from '../src/view/mapSky.js';
import { REGIONS } from '../src/view/regions.js';
import { SCREENS } from './helpers/mapScreens.js';
import { HEIGHTS, MEADOW, THICKET } from './helpers/mapScreens.js';

// A light that is not in the sky stands between the tokens, not behind one, and not where the signpost is.
function checkLowLight(layout, light, own, label) {
  for (const index of own.places) assert.ok(Math.abs(layout.places[index].x - light.x) > layout.token / 2, `${label}: clear of the tokens`);
  const sign = signOf(layout, light.region);
  assert.ok(sign.row !== light.row || Math.abs(sign.x - light.x) > 1, `${label}: clear of the signpost`);
}

function checkLight(layout, light, label) {
  assert.ok(light.x > 0 && light.x < layout.width, `${label}: across`);
  assert.ok(light.y > 0 && light.y < layout.height && light.r > 8, `${label}: up and down`);
  const own = stretchesOf(layout, light.row).find((stretch) => stretch.region === light.region);
  assert.ok(light.x >= own.from && light.x <= own.to, `${label}: over its own ground`);
  if (!light.sky) checkLowLight(layout, light, own, label);
}

test('the light of a region in the top row stands in the sky; the others stand low in their own haze', () => {
  for (const [width, height] of SCREENS) {
    const layout = layoutMap(12, width, height);
    const lights = REGIONS.map((region) => lightOf(layout, region));
    assert.equal(lights.at(-1).sky, true, 'the moon of the heights is always in the sky');
    assert.equal(lights[0].sky, layout.rows === 1);
    for (const light of lights) checkLight(layout, light, `${width}x${height}: the light of ${light.region.key}`);
  }
});

test('the moon has its seas, the suns have none; every light has a halo', () => {
  const layout = layoutMap(12, 1280, 720);
  const circles = (region) => lightMarkup(lightOf(layout, region)).split('<circle').length - 1;
  assert.deepEqual(REGIONS.map(circles), [3, 3, 6]);
  assert.ok(lightMarkup(lightOf(layout, THICKET)).includes(THICKET.tones.sun));
});

test('the sky over the top row is the sky of the regions that lie there', () => {
  const wide = skyOf(layoutMap(12, 1280, 720));
  assert.ok(wide.defs.includes(HEIGHTS.tones.skyTop) && wide.defs.includes(THICKET.tones.skyTop) && !wide.defs.includes(MEADOW.tones.skyTop));
  assert.ok(wide.markup.includes('url(#map-sky)') && wide.markup.includes('url(#map-sky-low)'));
  const narrow = skyOf(layoutMap(12, 375, 667));
  assert.ok(narrow.defs.includes(HEIGHTS.tones.skyTop) && !narrow.defs.includes(THICKET.tones.skyTop), 'on a narrow screen the top row is all heights');
  assert.ok(narrow.defs.includes('id="map-sky"') && narrow.defs.includes('id="map-sky-low"'));
});
