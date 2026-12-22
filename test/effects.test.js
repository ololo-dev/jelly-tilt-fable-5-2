import assert from 'node:assert/strict';
import { test } from 'node:test';
import { burstBits, drawEffects, hopTicks, makeEffects, puffDust, updateEffects } from '../src/view/effects.js';
import { PALETTE } from '../src/view/palette.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';

const FLOOR = { x: 5, y: 2, nx: 0, ny: 1 };
const DOWN = { x: 0, y: -10 };

function run(effects, seconds) {
  for (let i = 0; i < seconds * 60; i++) updateEffects(effects, DOWN, 1 / 60);
}

test('dust flies out along the ground to both sides, more of it for a harder landing', () => {
  const soft = makeEffects();
  puffDust(soft, FLOOR, 0.1);
  const hard = makeEffects();
  puffDust(hard, FLOOR, 1);
  assert.ok(hard.particles.length > soft.particles.length);
  assert.ok(hard.particles.some((p) => p.vx > 1) && hard.particles.some((p) => p.vx < -1));
  for (const p of hard.particles) assert.ok(p.vy > 0 && p.vy < Math.abs(p.vx), 'low and sideways');
});

test('on a slope the dust follows the slope', () => {
  const effects = makeEffects();
  const s = Math.SQRT1_2;
  puffDust(effects, { x: 0, y: 0, nx: -s, ny: s }, 1);
  for (const p of effects.particles) {
    const along = p.vx * s + p.vy * s;
    const off = -p.vx * s + p.vy * s;
    assert.ok(Math.abs(along) > off && off > 0);
  }
});

test('every effect is short: dust is gone within a second, paper bits within three', () => {
  const effects = makeEffects();
  puffDust(effects, FLOOR, 1);
  hopTicks(effects, () => 2, 5, 1);
  run(effects, 0.7);
  assert.equal(effects.particles.length, 0);
  burstBits(effects, 47, 3.3);
  assert.equal(effects.particles.length, 44);
  run(effects, 1);
  assert.ok(effects.particles.length > 20);
  run(effects, 1.6);
  assert.equal(effects.particles.length, 0);
});

test('a bump makes ink ticks hop off the ground on both sides of the blob, higher for more power', () => {
  const weak = makeEffects();
  hopTicks(weak, (x) => x / 10, 5, 0.3);
  const strong = makeEffects();
  hopTicks(strong, (x) => x / 10, 5, 1);
  assert.equal(strong.particles.length, 10);
  for (const p of strong.particles) {
    assert.ok(Math.abs(p.y - p.x / 10 - 0.08) < 1e-9, 'each starts on the ground where it stands');
    assert.equal(p.colour, PALETTE.ink);
    assert.ok(p.vy > 0);
  }
  assert.ok(strong.particles.some((p) => p.x < 4) && strong.particles.some((p) => p.x > 6));
  const meanRise = (effects) => effects.particles.reduce((sum, p) => sum + p.vy, 0) / effects.particles.length;
  assert.ok(meanRise(strong) > 2 * meanRise(weak));
});

test('paper bits burst upward, then fall the way the world\'s gravity pulls', () => {
  const effects = makeEffects();
  burstBits(effects, 0, 0);
  for (const p of effects.particles) assert.ok(p.vy > 0);
  for (let i = 0; i < 60; i++) updateEffects(effects, { x: 5, y: -8.66 }, 1 / 60);
  const mean = (key) => effects.particles.reduce((sum, p) => sum + p[key], 0) / effects.particles.length;
  assert.ok(mean('vy') < 0, 'falling');
  assert.ok(mean('vx') > 0.5, 'and drifting to the low side of a tilted world');
});

test('effects start big and bright, then thin out', () => {
  const effects = makeEffects();
  puffDust(effects, FLOOR, 1);
  const radiusAndAlpha = () => {
    const ctx = fakeContext();
    drawEffects(ctx, { particles: [effects.particles[0]] });
    return ctx.calls.find((call) => call.name === 'arc').args[2];
  };
  run(effects, 0.1);
  const early = radiusAndAlpha();
  run(effects, 0.2);
  assert.ok(radiusAndAlpha() < early);
});

test('each kind is drawn its own way, and the canvas is left opaque', () => {
  const effects = makeEffects();
  puffDust(effects, FLOOR, 0.2);
  hopTicks(effects, () => 2, 5, 1);
  burstBits(effects, 47, 3);
  run(effects, 0.05);
  const ctx = fakeContext();
  drawEffects(ctx, effects);
  assert.equal(countCalls(ctx, 'arc'), 5);
  assert.equal(countCalls(ctx, 'stroke'), 10);
  assert.equal(countCalls(ctx, 'ellipse'), 44);
  assert.equal(ctx.globalAlpha, 1);
});

test('the same events give the same particles: the picture repeats', () => {
  const a = makeEffects();
  const b = makeEffects();
  for (const effects of [a, b]) {
    puffDust(effects, FLOOR, 0.7);
    burstBits(effects, 1, 1);
  }
  assert.deepEqual(a.particles, b.particles);
});
