import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawFlag } from '../src/view/flagArt.js';
import { PALETTE } from '../src/view/palette.js';
import { buildScenery } from '../src/view/scenery.js';
import { coloursUsed } from './helpers/drawn.js';
import { LEVEL_1 } from './helpers/drive.js';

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
