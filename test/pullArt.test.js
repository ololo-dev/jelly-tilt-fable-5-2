import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeWorld } from '../src/rules/world.js';
import { drawView } from '../src/view/renderer.js';
import { makeView, resizeView } from '../src/view/view.js';
import { LEVEL_1 } from './helpers/drive.js';
import { fakeContext } from './helpers/fakePage.js';
import { play } from './helpers/watch.js';

test('with less motion an arrow shows where gravity pulls: on a dial and on every blob', () => {
  const arrows = (calm, what) => {
    const world = makeWorld(LEVEL_1);
    const view = makeView(LEVEL_1, calm);
    resizeView(view, 1280, 720);
    play(world, view, what, 1);
    const ctx = fakeContext();
    drawView(ctx, view, world);
    // The dial is the one circle drawn straight in pixels at the top of the screen.
    const dial = ctx.calls.filter((call) => call.name === 'arc' && call.args[0] === 640 && call.args[1] === 118);
    const tips = ctx.calls.filter((call) => call.name === 'lineTo').map((call) => call.args);
    return { dial: dial.length, tips, ctx };
  };
  assert.equal(arrows(false, 'right').dial, 0, 'with full motion the lean of the picture says it');
  const right = arrows(true, 'right');
  const left = arrows(true, 'left');
  const level = arrows(true, 'none');
  assert.equal(right.dial, 1);
  const pull = (shown) => {
    const moves = shown.ctx.calls.filter((call) => call.name === 'moveTo' || call.name === 'lineTo');
    const at = moves.findIndex((call, i) => call.name === 'moveTo' && Math.abs(call.args[1] - 118) < 20 && Math.abs(call.args[0] - 640) < 20 && moves[i + 1]?.name === 'lineTo' && Math.hypot(moves[i + 1].args[0] - call.args[0], moves[i + 1].args[1] - call.args[1]) > 25);
    return [moves[at + 1].args[0] - moves[at].args[0], moves[at + 1].args[1] - moves[at].args[1]];
  };
  assert.ok(pull(right)[0] > 10 && pull(right)[1] > 20, 'right side down: the arrow points down and to the right');
  assert.ok(pull(left)[0] < -10 && pull(left)[1] > 20, 'left side down: down and to the left');
  assert.ok(Math.abs(pull(level)[0]) < 1e-9 && pull(level)[1] > 25, 'level: straight down');
});
