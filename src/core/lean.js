import { GRAVITY, MAX_TILT_DEGREES } from './constants.js';

const MAX_TILT = (MAX_TILT_DEGREES * Math.PI) / 180;

/**
 * Sine and cosine for small angles (|radians| < 1), from the series and one
 * square root. Math.sin may round differently from one JS engine to the
 * next; this gives every engine the same bits, so a recorded walkthrough
 * ends on the same step everywhere.
 */
export function smallTurn(radians) {
  const r2 = radians * radians;
  const sin = radians * (1 - (r2 / 6) * (1 - (r2 / 20) * (1 - (r2 / 42) * (1 - r2 / 72))));
  return { sin, cos: Math.sqrt(1 - sin * sin) };
}

/**
 * Gravity in the level's own frame for a lean between -1 (full tilt left)
 * and 1 (full tilt right). The right side going down pulls things right.
 */
export function gravityFor(lean) {
  const { sin, cos } = smallTurn(lean * MAX_TILT);
  return { x: GRAVITY * sin, y: -GRAVITY * cos };
}
