import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawBackdrop, drawSky } from '../src/view/backdrop.js';
import { PALETTE } from '../src/view/palette.js';
import { buildScenery } from '../src/view/scenery.js';
import { camera, coloursUsed } from './helpers/drawn.js';
import { LEVEL_1 } from './helpers/drive.js';
import { countCalls } from './helpers/fakePage.js';

test('the sky is the light: it is drawn upright in screen pixels, never leaning', () => {
  const cam = camera();
  cam.tilt = 0.5;
  const { used, ctx } = coloursUsed((recorder) => drawSky(recorder, cam, buildScenery(LEVEL_1)));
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
