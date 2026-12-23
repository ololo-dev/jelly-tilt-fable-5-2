import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { landmarkArt, landmarkOf, layoutMap, pathStretches, ridgeColour, sceneryOf, signpostsOf } from '../src/view/mapArt.js';
import { REGIONS } from '../src/view/regions.js';

const SCREENS = [[1280, 720], [375, 667], [667, 375], [800, 600], [320, 568], [568, 320]];

test('every level has a place on the screen, with room around it, at any size', () => {
  for (const [width, height] of SCREENS) {
    const layout = layoutMap(12, width, height);
    assert.equal(layout.places.length, 12);
    assert.equal(layout.cols * layout.rows >= 12, true);
    for (const place of layout.places) {
      assert.ok(place.x > 30 && place.x < width - 30, `${width}x${height}: x ${place.x}`);
      assert.ok(place.y > 70 && place.y < height - 60, `${width}x${height}: y ${place.y}`);
    }
  }
});

test('a narrow screen folds the path into more rows instead of shrinking it', () => {
  assert.deepEqual([layoutMap(12, 1280, 720).cols, layoutMap(12, 1280, 720).rows], [6, 2]);
  assert.deepEqual([layoutMap(12, 800, 600).cols, layoutMap(12, 800, 600).rows], [4, 3]);
  assert.deepEqual([layoutMap(12, 375, 667).cols, layoutMap(12, 375, 667).rows], [3, 4]);
  assert.deepEqual([layoutMap(12, 667, 375).cols, layoutMap(12, 667, 375).rows], [6, 2], 'a phone on its side has two long rows');
  for (const [width, height] of SCREENS) {
    const { cell } = layoutMap(12, width, height);
    assert.ok(cell.w >= 90 && cell.h >= 110, `${width}x${height}: a cell of ${cell.w.toFixed(0)} by ${cell.h.toFixed(0)}`);
  }
});

test('the path climbs: rows run back and forth, the first at the bottom, and neighbours are next to each other', () => {
  const layout = layoutMap(12, 375, 667);
  const { places, cell } = layout;
  assert.ok(places[0].x < places[1].x && places[1].x < places[2].x, 'the first row runs right');
  assert.ok(places[3].x > places[4].x && places[4].x > places[5].x, 'the second runs back');
  assert.ok(places[3].y < places[2].y - cell.h * 0.5, 'and stands higher');
  for (let i = 1; i < places.length; i++) {
    const far = Math.hypot(places[i].x - places[i - 1].x, places[i].y - places[i - 1].y);
    assert.ok(far < 1.5 * Math.max(cell.w, cell.h), `from ${i} to ${i + 1} is one step`);
  }
  assert.ok(Math.abs(places[2].x - places[3].x) < cell.w * 0.3, 'the path turns where the row ends');
});

test('the layout is the same every time', () => {
  assert.deepEqual(layoutMap(12, 375, 667), layoutMap(12, 375, 667));
});

test('a stretch of path joins each place to the next, end to end', () => {
  const { places } = layoutMap(12, 1280, 720);
  const stretches = pathStretches(places);
  assert.equal(stretches.length, 11);
  stretches.forEach((d, i) => {
    assert.ok(d.startsWith(`M${places[i].x.toFixed(1)},${places[i].y.toFixed(1)} C`));
    assert.ok(d.endsWith(` ${places[i + 1].x.toFixed(1)},${places[i + 1].y.toFixed(1)}`));
  });
});

test('the ridges pale with height', () => {
  const brightness = (hex) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
  const colours = [0, 1, 2, 3].map((row) => ridgeColour(row, 4));
  for (const colour of colours) assert.match(colour, /^#[0-9a-f]{6}$/);
  for (let i = 1; i < colours.length; i++) assert.ok(brightness(colours[i]) > brightness(colours[i - 1]));
  assert.equal(ridgeColour(0, 1), ridgeColour(0, 4), 'one row alone is the meadow');
});

test('the scenery is a picture: sky, lights, a summit, ridges far to near and trees on them', () => {
  const layout = layoutMap(12, 375, 667);
  const svg = sceneryOf(layout);
  assert.equal(svg.split('class="map-ridge"').length - 1, 2 * layout.rows - 1, 'a ridge for every row and one between');
  assert.ok(svg.includes('url(#map-sky)') && svg.includes('id="map-mist-fade"'));
  assert.equal(svg.split('class="map-light"').length - 1, 3, 'a sun or a moon for every region');
  assert.equal(svg.split('stroke-width="2.5" stroke-linecap="round"/>').length - 1, 5 * layout.rows, 'five trees a row');
  assert.ok(!svg.includes('NaN'));
  assert.equal(sceneryOf(layoutMap(12, 375, 667)), svg, 'the same picture every time');
});

test('all three regions are on the map at any size: ground, light, plants, creatures and a signpost each', () => {
  for (const [width, height] of SCREENS) {
    const layout = layoutMap(12, width, height);
    const svg = sceneryOf(layout);
    const signs = signpostsOf(layout);
    for (const region of REGIONS) {
      const label = `${width}x${height}: ${region.name}`;
      assert.ok(svg.includes(ridgeColour(0, layout.rows, region)) || svg.includes(ridgeColour(layout.rows - 1, layout.rows, region)) || svg.includes(ridgeColour(1, layout.rows, region)), `${label} has ground of its own`);
      assert.ok(svg.includes(`class="map-light" data-region="${region.key}"`), `${label} has its light`);
      assert.ok(svg.includes(`data-kind="${region.plants.flower}"`) || svg.includes(`data-kind="${region.plants.tall}"`), `${label} has its plants`);
      assert.ok(region.creatures.some((kind) => svg.includes(`class="map-creature" data-kind="${kind}"`)), `${label} has its creatures`);
      assert.ok(signs.includes(`data-region="${region.key}"`) && region.name.split(' ').every((word) => signs.includes(`>${word}</text>`)), `${label} is named`);
    }
  }
});

test('no place hangs off the foot of the screen with its name, stars and time', () => {
  for (const [width, height] of SCREENS) {
    const layout = layoutMap(12, width, height);
    for (const place of layout.places) assert.ok(place.y + layout.token / 2 + 74 <= height, `${width}x${height}`);
  }
});

test('every level wears a landmark of what stands in it', () => {
  const marks = LEVELS.map((level, i) => landmarkOf(level, i === LEVELS.length - 1));
  assert.deepEqual(marks.slice(0, 6), ['meadow', 'burrow', 'puffball', 'wind', 'thorns', 'gate']);
  assert.equal(marks.at(-1), 'summit');
  for (const mark of new Set(marks)) assert.ok(landmarkArt(mark).startsWith('<'), mark);
});
