import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVEL_1, LEVEL_2 } from './helpers/drive.js';
import { heightAt } from '../src/rules/terrain.js';
import { enterWorld, makeCamera, resizeCamera } from '../src/view/camera.js';
import { PALETTE } from '../src/view/palette.js';
import { buildScenery, drawBackdrop, drawFlag, drawGround, drawSky } from '../src/view/scenery.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';

function camera(x = 10, width = 1280, height = 720) {
  const cam = makeCamera();
  resizeCamera(cam, width, height);
  cam.x = x;
  cam.y = 3;
  return cam;
}

/** Fill and stroke colours in the order they were used on a recording context. */
function coloursUsed(draw) {
  const used = [];
  const ctx = fakeContext();
  const recorder = new Proxy(ctx, {
    set(target, name, value) {
      if (name === 'fillStyle' || name === 'strokeStyle') used.push(value);
      target[name] = value;
      return true;
    },
  });
  draw(recorder);
  return { used, ctx };
}

test('the scenery of a level is laid out the same every time', () => {
  const a = buildScenery(LEVEL_1);
  const b = buildScenery(LEVEL_1);
  assert.deepEqual(a.tufts, b.tufts);
  assert.deepEqual(a.hills.map((hill) => hill.trees), b.hills.map((hill) => hill.trees));
  assert.deepEqual(a.clouds, b.clouds);
});

test('the drawn ground is the level\'s ground, running on flat beyond the end walls', () => {
  const [outline] = buildScenery(LEVEL_1).outlines;
  assert.deepEqual(outline.slice(1, -1), LEVEL_1.terrain.strips[0].map((p) => [p.x, p.y]));
  assert.deepEqual(outline[0], [-60, 8]);
  assert.deepEqual(outline.at(-1), [110, 8]);
});

test('grass grows on what can be stood on, and the three walls are faces of earth', () => {
  const scenery = buildScenery(LEVEL_1);
  assert.equal(scenery.tops.length, 4, 'left top, B to G, H to K, right top');
  assert.deepEqual(scenery.tops[1].map(([x]) => x), [0, 8, 14, 20, 26, 30]);
  assert.deepEqual(scenery.walls.map((wall) => [wall.x, wall.bottom, wall.top, wall.lit]), [
    [0, 2, 8, false],
    [30, 2, 3.2, true],
    [50, 1.7, 8, true],
  ]);
  assert.deepEqual([scenery.pits, scenery.caves, scenery.undersides, scenery.roots], [[], [], [], []]);
});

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
    drawGround(recorder, scenery, cam, 1, []);
  });
  assert.ok(used.includes(PALETTE.cave), 'the hollow under the rock is drawn');
});

test('every tuft of grass stands on the ground', () => {
  const { tufts } = buildScenery(LEVEL_1);
  assert.ok(tufts.length > 100);
  for (const tuft of tufts.filter((t) => t.x > 0.5 && t.x < 49.5 && Math.abs(t.x - 30) > 0.5)) {
    assert.ok(Math.abs(tuft.y - heightAt(LEVEL_1.terrain, tuft.x)) < 0.1, `tuft at ${tuft.x}`);
  }
  assert.ok(tufts.some((tuft) => tuft.flower), 'and some carry a flower');
});

test('the sky is the light: it is drawn upright in screen pixels, never leaning', () => {
  const cam = camera();
  cam.tilt = 0.5;
  const { used, ctx } = coloursUsed((recorder) => drawSky(recorder, cam));
  assert.equal(countCalls(ctx, 'rotate'), 0);
  assert.deepEqual(ctx.calls.find((call) => call.name === 'fillRect').args, [0, 0, 1280, 720]);
  assert.ok(used.includes(PALETTE.sun));
  assert.equal(ctx.globalAlpha, 1);
});

test('hills and clouds lean with the world and leave the canvas as they found it', () => {
  const cam = camera();
  cam.tilt = 0.4;
  const scenery = buildScenery(LEVEL_1);
  const { used, ctx } = coloursUsed((recorder) => drawBackdrop(recorder, scenery, cam, 1));
  assert.equal(countCalls(ctx, 'rotate'), 4, 'clouds and three layers of hills');
  for (const call of ctx.calls.filter((c) => c.name === 'rotate')) assert.equal(call.args[0], 0.4);
  assert.equal(countCalls(ctx, 'save'), countCalls(ctx, 'restore'));
  assert.deepEqual(used.filter((c) => c !== PALETTE.cloud), [PALETTE.hillFar, PALETTE.hillMid, PALETTE.hillNear]);
});

test('the ground is soil with grass on top and an ink line along its edge', () => {
  const cam = camera();
  const scenery = buildScenery(LEVEL_1);
  const { used, ctx } = coloursUsed((recorder) => {
    enterWorld(recorder, cam);
    drawGround(recorder, scenery, cam, 2, [{ x: 10, y: 2, reach: 0.5 }]);
  });
  for (const colour of ['soil', 'soilDeep', 'soilLit', 'grass', 'grassRim', 'ink']) {
    assert.ok(used.includes(PALETTE[colour]), `${colour} is used`);
  }
  assert.equal(countCalls(ctx, 'clip'), 1);
  assert.equal(countCalls(ctx, 'save'), countCalls(ctx, 'restore'));
});

test('only the part of the level near the camera is drawn', () => {
  const scenery = buildScenery(LEVEL_1);
  const blades = (x) => {
    const cam = camera(x, 375, 667);
    const { ctx } = coloursUsed((recorder) => drawGround(recorder, scenery, cam, 0, [{ x, y: 2, reach: 0.5 }]));
    return countCalls(ctx, 'quadraticCurveTo');
  };
  const all = scenery.tufts.reduce((sum, tuft) => sum + tuft.blades.length, 0);
  assert.ok(blades(10) > 20);
  assert.ok(blades(10) < all / 2, 'far tufts are skipped');
});

test('grass bends away under the blob', () => {
  const scenery = buildScenery(LEVEL_1);
  const tuft = scenery.tufts.find((t) => t.x > 4 && t.x < 6);
  const tipOf = (blobX) => {
    const cam = camera(5);
    const { ctx } = coloursUsed((recorder) => drawGround(recorder, { ...scenery, tufts: [tuft] }, cam, 0, [{ x: blobX, y: 2, reach: 0.5 }]));
    return ctx.calls.find((call) => call.name === 'quadraticCurveTo').args[2];
  };
  const free = tipOf(20);
  assert.ok(tipOf(tuft.x - 0.3) > free + 0.05, 'a blob on its left pushes it right');
  assert.ok(tipOf(tuft.x + 0.3) < free - 0.05, 'a blob on its right pushes it left');
});

test('the flag stands at the level\'s flag point, in the one other loud colour', () => {
  const scenery = buildScenery(LEVEL_1);
  const { used, ctx } = coloursUsed((recorder) => drawFlag(recorder, scenery, 0, 0));
  assert.ok(used.includes(PALETTE.flag));
  const pole = ctx.calls.filter((call) => call.name === 'lineTo' && call.args[0] === 47 && call.args[1] === 3.7);
  assert.equal(pole.length, 2, 'a pole 2 m tall, drawn in ink and in paper');
});

test('the flag flutters harder once the level is finished', () => {
  const scenery = buildScenery(LEVEL_1);
  const tipAt = (cheer) => {
    const { ctx } = coloursUsed((recorder) => drawFlag(recorder, scenery, 0.4, cheer));
    return ctx.calls.filter((call) => call.name === 'lineTo').map((call) => call.args[1]);
  };
  assert.notDeepEqual(tipAt(0), tipAt(1));
});
