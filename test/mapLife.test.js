import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layoutMap } from '../src/view/mapArt.js';
import { crestOf, stretchesOf } from '../src/view/mapLand.js';
import { crestAt, figureScale, lifeOf, standingRoom } from '../src/view/mapLife.js';
import { REGIONS } from '../src/view/regions.js';

const SCREENS = [[1280, 720], [375, 667], [667, 375], [800, 600], [320, 568]];

const kindsIn = (svg, what) => [...svg.matchAll(new RegExp(`class="map-${what}" data-kind="(\\w+)"`, 'g'))].map((match) => match[1]);

test('the height of a crest between two of its points lies between and around them', () => {
  const layout = layoutMap(12, 800, 600);
  const crest = crestOf(layout, 0);
  for (const [x, y] of crest.slice(1)) assert.ok(Math.abs(crestAt(layout, crest, x) - y) < 1e-6);
  const lows = Math.min(...crest.map(([, y]) => y)) - 0.05 * layout.cell.h;
  const highs = Math.max(...crest.map(([, y]) => y));
  for (let x = 0; x <= 800; x += 13) assert.ok(crestAt(layout, crest, x) >= lows - 1e-6 && crestAt(layout, crest, x) <= highs + 1e-6);
});

test('nothing stands behind a token, or where it is told not to', () => {
  for (const [width, height] of SCREENS) {
    const layout = layoutMap(12, width, height);
    for (let row = 0; row < layout.rows; row++) {
      const tokens = layout.places.filter((place) => place.row === row).map((place) => place.x);
      const runs = standingRoom(layout, row, [width / 2]);
      assert.ok(runs.length > 0 && runs.every((run) => run.length > 0));
      for (const x of runs.flat()) {
        assert.ok(tokens.every((token) => Math.abs(x - token) > layout.token / 2), `${width}x${height}: ${x} is behind a token`);
        assert.ok(Math.abs(x - width / 2) > 0.5 * figureScale(layout) && x > 0 && x < width);
      }
    }
  }
});

test('each part of a row carries the plants and creatures of its own region, standing on the crest', () => {
  const layout = layoutMap(12, 1280, 720);
  const [meadow, thicket] = stretchesOf(layout, 0);
  const crest = crestOf(layout, 0);
  const svg = lifeOf(layout, 0, [meadow, thicket], crest);
  const figures = svg.split('<g transform="translate(').slice(1);
  assert.ok(figures.length > 8);
  for (const figure of figures) {
    const [x, y] = figure.split(')')[0].split(',').map(Number);
    const kind = figure.match(/data-kind="(\w+)"/)[1];
    const region = x <= meadow.to ? meadow.region : thicket.region;
    assert.ok(['grass', region.plants.flower, region.plants.tall, ...region.creatures].includes(kind), `${kind} at ${x} is not of ${region.key}`);
    assert.ok(y <= crestAt(layout, crest, x) + 1.6, 'it stands on the crest, or hovers over it');
  }
  assert.equal(lifeOf(layout, 0, [meadow, thicket], crest), svg, 'the same every time');
});

test('over the whole map every region shows creatures, and the turns go round its kinds', () => {
  for (const [width, height] of SCREENS) {
    const layout = layoutMap(12, width, height);
    const turns = {};
    let svg = '';
    for (let row = 0; row < layout.rows; row++) svg += lifeOf(layout, row, stretchesOf(layout, row), crestOf(layout, row), { turns });
    for (const region of REGIONS) assert.ok(turns[region.key] >= 1, `${width}x${height}: ${region.key} has a creature`);
    assert.ok(new Set(kindsIn(svg, 'creature')).size >= 3 && new Set(kindsIn(svg, 'plant')).size >= 5, `${width}x${height}`);
  }
});

test('where a signpost stands, no figure does', () => {
  const layout = layoutMap(12, 375, 667);
  const crest = crestOf(layout, 0);
  const stretches = stretchesOf(layout, 0);
  const free = lifeOf(layout, 0, stretches, crest);
  const [x] = free.split('<g transform="translate(')[1].split(',').map(Number);
  assert.ok(!lifeOf(layout, 0, stretches, crest, { avoid: [x] }).includes(`translate(${x.toFixed(1)},`));
});
