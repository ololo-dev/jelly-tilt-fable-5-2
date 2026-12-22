import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brushStroke, clamp, ease, hash, lerp, makeRandom, noise, smoothRing, taper, tracePolyline } from '../src/view/ink.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';

test('the same seed draws the same numbers, all between 0 and 1', () => {
  const a = makeRandom(3);
  const b = makeRandom(3);
  const c = makeRandom(4);
  const first = Array.from({ length: 50 }, a);
  assert.deepEqual(first, Array.from({ length: 50 }, b));
  assert.notDeepEqual(first, Array.from({ length: 50 }, c));
  for (const value of first) assert.ok(value >= 0 && value < 1);
  assert.equal(hash(12), hash(12));
});

test('noise is smooth, repeatable and stays within -1 and 1', () => {
  for (let t = 0; t < 20; t += 0.13) {
    const value = noise(t, 2);
    assert.ok(value >= -1 && value <= 1);
    assert.ok(Math.abs(noise(t + 0.01, 2) - value) < 0.05, 'near points have near values');
    assert.equal(noise(t, 2), value);
  }
  assert.notEqual(noise(3.3, 1), noise(3.3, 2));
});

test('lerp, clamp and ease do what their names say', () => {
  assert.equal(lerp(2, 6, 0.25), 3);
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
  assert.equal(ease(0, 8, 0.5, 0.5), 4, 'half the way in one half-life');
  assert.equal(ease(0, 8, 0.5, 1), 6);
  assert.equal(ease(5, 5, 0.1, 1), 5);
});

test('a smooth ring runs through the middles of the edges and stays inside the corners', () => {
  const xs = [1, 0, -1, 0];
  const ys = [0, 1, 0, -1];
  const points = smoothRing(xs, ys, 4, 4);
  assert.equal(points.length, 16);
  assert.deepEqual(points[0], [0.5, -0.5]);
  for (const [x, y] of points) assert.ok(Math.abs(x) + Math.abs(y) <= 1 + 1e-12);
  const radii = points.map(([x, y]) => Math.hypot(x, y));
  assert.ok(Math.max(...radii) - Math.min(...radii) < 0.06, 'a square of points becomes nearly a circle');
});

test('a brush stroke is a filled shape as wide as it is told to be', () => {
  const ctx = fakeContext();
  brushStroke(ctx, [[0, 0], [10, 0], [20, 0]], () => 4);
  const lines = ctx.calls.filter((call) => call.name === 'moveTo' || call.name === 'lineTo').map((call) => call.args);
  assert.deepEqual(lines, [[0, 2], [10, 2], [20, 2], [20, -2], [10, -2], [0, -2]]);
  assert.equal(countCalls(ctx, 'fill'), 1);
  assert.equal(countCalls(ctx, 'stroke'), 0);
});

test('a closed brush stroke is a ring: outer and inner edge, filled between', () => {
  const ctx = fakeContext();
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  brushStroke(ctx, square, () => 2, true);
  assert.equal(countCalls(ctx, 'closePath'), 2);
  assert.deepEqual(ctx.calls.at(-1), { name: 'fill', args: ['evenodd'] });
});

test('a tapered stroke is thin at its ends and full in the middle', () => {
  const width = taper(11, 10);
  assert.ok(width(0) < 5 && width(10) < 5);
  assert.ok(width(5) > 8);
});

test('a polyline is one move and then lines', () => {
  const ctx = fakeContext();
  tracePolyline(ctx, [[1, 2], [3, 4], [5, 6]]);
  assert.deepEqual(ctx.calls.map((call) => call.name), ['moveTo', 'lineTo', 'lineTo']);
});
