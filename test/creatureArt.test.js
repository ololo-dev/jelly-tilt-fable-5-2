import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { heightAt } from '../src/rules/terrain.js';
import { drawCreatures, pupilOf } from '../src/view/creatureArt.js';
import { PALETTE } from '../src/view/palette.js';
import { REGIONS } from '../src/view/regions.js';
import { LEVEL_1 } from './helpers/drive.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';
import { live, one, settle, worldAt } from './helpers/settled.js';

test('the eyes are on the blob whichever way a creature faces', () => {
  for (const facing of [1, -1]) {
    const tuck = { ...one('tuck'), facing };
    live([tuck], worldAt(tuck.x + 4), 1);
    assert.ok(tuck.look.x > 0.9);
    // The drawing is mirrored for one that faces left: there the pupil must be mirrored back.
    assert.equal(Math.sign(pupilOf(tuck).x * facing), 1);
    assert.equal(pupilOf(tuck).y, tuck.look.y);
  }
});

test('creatures are drawn in the fur of their region, with ink and eyes, and none of the colours of a thing', () => {
  const acting = [PALETTE.blob, PALETTE.berry, PALETTE.flag, PALETTE.puff, PALETTE.puffSpot, PALETTE.thorn, PALETTE.thornTip, PALETTE.gate];
  for (const region of REGIONS) {
    const level = LEVELS[region.levels[0] - 1];
    const creatures = settle(level);
    live(creatures, worldAt(creatures[0].x + 1, { level }), 1);
    const ctx = fakeContext();
    drawCreatures(ctx, creatures, level.terrain, { min: -1e9, max: 1e9 }, region);
    assert.equal(countCalls(ctx, 'save'), creatures.length);
    assert.equal(countCalls(ctx, 'save'), countCalls(ctx, 'restore'));
    assert.ok(ctx.colours.includes(region.tones.fur) && ctx.colours.includes(PALETTE.eye) && ctx.colours.includes(PALETTE.ink));
    for (const colour of acting) assert.ok(!ctx.colours.includes(colour), `${region.key} draws a creature in ${colour}`);
    const none = fakeContext();
    drawCreatures(none, creatures, level.terrain, { min: 500, max: 600 }, region);
    assert.equal(countCalls(none, 'save'), 0, 'out of view, not drawn');
  }
});

test('a creature is drawn where it stands: on the ground, slid by the tilt, lifted by its flight', () => {
  const flit = one('flit');
  live([flit], worldAt(flit.x - 1.5, { tilt: 0.3 }), 2);
  const ctx = fakeContext();
  drawCreatures(ctx, [flit], LEVEL_1.terrain, { min: 0, max: 60 }, REGIONS[1]);
  const [x, y] = ctx.calls.find((call) => call.name === 'translate').args;
  assert.ok(Math.abs(x - (flit.x + flit.slide + flit.air.x)) < 1e-9);
  assert.ok(Math.abs(y - (heightAt(LEVEL_1.terrain, flit.x) + flit.air.y)) < 1e-9);
  assert.deepEqual(ctx.calls.find((call) => call.name === 'scale').args, [flit.facing, 1]);
});
