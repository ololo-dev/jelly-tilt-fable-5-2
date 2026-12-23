import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enterWorld, visibleSpan } from '../src/view/camera.js';
import { drawGround } from '../src/view/ground.js';
import { PALETTE } from '../src/view/palette.js';
import { drawPlants } from '../src/view/plantArt.js';
import { buildScenery } from '../src/view/scenery.js';
import { camera, coloursUsed, grassOf } from './helpers/drawn.js';
import { LEVEL_1, LEVEL_2 } from './helpers/drive.js';
import { countCalls } from './helpers/fakePage.js';

test('a level with a rock and a pit gets an underside with roots, a dim hollow and a dark shaft', () => {
  const scenery = buildScenery(LEVEL_2);
  assert.equal(scenery.outlines.length, 3, 'two strips of ground and the roof of the tunnel');
  assert.deepEqual(scenery.pits, [{ from: 43, to: 47.4, top: 2.8 }]);
  assert.equal(scenery.undersides.length, 3, 'the two arches and the squeeze between them');
  assert.deepEqual(scenery.undersides.map((run) => run[0][1]), [4.1, 3.3, 4.1]);
  assert.ok(scenery.caves.every((cave) => cave.bottom < 2 && cave.top > 3.3));
  assert.ok(scenery.roots.length > 10 && scenery.roots.every((root) => root.x >= 7.8 && root.x <= 26.2));
  const pitWalls = scenery.walls.filter((wall) => wall.x === 43 || wall.x === 47.4);
  assert.deepEqual(pitWalls.map((wall) => wall.lit), [false, true], 'the sides of the pit are walls too');
  const cam = camera(18);
  const { used } = coloursUsed((recorder) => {
    enterWorld(recorder, cam);
    drawGround(recorder, scenery, cam, 1);
  });
  assert.ok(used.includes(PALETTE.cave), 'the hollow under the rock is drawn');
});

test('the ground is soil with grass on top and an ink line along its edge', () => {
  const cam = camera();
  const scenery = buildScenery(LEVEL_1);
  const { used, ctx } = coloursUsed((recorder) => {
    enterWorld(recorder, cam);
    drawGround(recorder, scenery, cam, 2);
  });
  for (const colour of ['soil', 'soilDeep', 'soilLit', 'grass', 'grassRim', 'ink']) {
    assert.ok(used.includes(PALETTE[colour]), `${colour} is used`);
  }
  assert.equal(countCalls(ctx, 'clip'), 1);
  assert.equal(countCalls(ctx, 'save'), countCalls(ctx, 'restore'));
});

test('only the part of the level near the camera is drawn', () => {
  const scenery = buildScenery(LEVEL_1);
  const tufts = grassOf(scenery);
  const blades = (x) => {
    const cam = camera(x, 375, 667);
    const { ctx } = coloursUsed((recorder) => {
      drawGround(recorder, scenery, cam, 0);
      for (const front of [false, true]) drawPlants(recorder, tufts, visibleSpan(cam), scenery.region, front);
    });
    return countCalls(ctx, 'quadraticCurveTo');
  };
  const all = tufts.reduce((sum, tuft) => sum + tuft.blades.length, 0);
  assert.ok(blades(10) > 20);
  assert.ok(blades(10) < all / 2, 'far tufts are skipped');
});
