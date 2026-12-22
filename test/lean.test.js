import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gravityFor, smallTurn } from '../src/core/lean.js';

const near = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} is not ${expected}`);

test('smallTurn agrees with the library sine and cosine', () => {
  for (const radians of [-0.6, -0.3, 0, 0.1, 0.314, 0.5236]) {
    const turn = smallTurn(radians);
    near(turn.sin, Math.sin(radians));
    near(turn.cos, Math.cos(radians));
  }
});

test('a level world pulls straight down at 10 m/s²', () => {
  assert.deepEqual(gravityFor(0), { x: 0, y: -10 });
});

test('at full tilt gravity leans 30° from the level\'s own down, at the same strength', () => {
  const right = gravityFor(1);
  near(right.x, 5);
  near(right.y, -10 * Math.cos(Math.PI / 6));
  near(Math.hypot(right.x, right.y), 10);
  near(gravityFor(-1).x, -5);
});
