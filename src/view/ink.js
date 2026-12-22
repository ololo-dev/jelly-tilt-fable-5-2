// The hand in the line: repeatable randomness, wobble, and strokes whose width
// swells and thins like a brush pen. Nothing here knows about the game.

/** A repeatable pseudo-random number in [0, 1) for an integer. */
export function hash(n) {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A repeatable stream of numbers in [0, 1), so that pictures are the same every time. */
export function makeRandom(seed) {
  let i = seed * 1013;
  return () => hash(i++);
}

/** Smooth noise in [-1, 1] along t; a different `seed` gives a different curve. */
export function noise(t, seed = 0) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  const a = hash(i + seed * 7919);
  const b = hash(i + 1 + seed * 7919);
  return (a + (b - a) * u) * 2 - 1;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Ease toward a target so that half the remaining way is covered every `halfLife` seconds. */
export function ease(value, target, halfLife, dt) {
  return target + (value - target) * Math.pow(0.5, dt / halfLife);
}

/** Trace an open line through points given as [x, y] pairs. */
export function tracePolyline(ctx, points) {
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
}

/**
 * Points along a smooth closed curve through a ring of points: each ring point
 * pulls the curve like the control point of a quadratic arc between edge midpoints.
 * @param {ArrayLike<number>} xs @param {ArrayLike<number>} ys @param {number} n ring size
 * @param {number} perEdge samples per ring point
 * @returns {[number, number][]}
 */
export function smoothRing(xs, ys, n, perEdge = 3) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const h = (i + n - 1) % n;
    const j = (i + 1) % n;
    const ax = (xs[h] + xs[i]) / 2;
    const ay = (ys[h] + ys[i]) / 2;
    const bx = (xs[i] + xs[j]) / 2;
    const by = (ys[i] + ys[j]) / 2;
    for (let k = 0; k < perEdge; k++) {
      const t = k / perEdge;
      const u = 1 - t;
      out.push([u * u * ax + 2 * u * t * xs[i] + t * t * bx, u * u * ay + 2 * u * t * ys[i] + t * t * by]);
    }
  }
  return out;
}

/** Trace a closed outline through points given as [x, y] pairs. */
export function traceClosed(ctx, points) {
  tracePolyline(ctx, points);
  ctx.closePath();
}

function sideOf(points, i, closed) {
  const last = points.length - 1;
  const a = points[i > 0 ? i - 1 : closed ? last : 0];
  const b = points[i < last ? i + 1 : closed ? 0 : last];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return [-dy / len, dx / len];
}

/**
 * Fill a stroke whose width changes along its length, like a pressed brush pen.
 * @param {[number, number][]} points
 * @param {(i: number, side: [number, number]) => number} widthAt  full width at point i;
 *   `side` is the unit vector across the stroke there
 * @param {boolean} closed  join the end to the start
 */
export function brushStroke(ctx, points, widthAt, closed = false) {
  const left = [];
  const right = [];
  for (let i = 0; i < points.length; i++) {
    const side = sideOf(points, i, closed);
    const half = widthAt(i, side) / 2;
    left.push([points[i][0] + side[0] * half, points[i][1] + side[1] * half]);
    right.push([points[i][0] - side[0] * half, points[i][1] - side[1] * half]);
  }
  ctx.beginPath();
  if (closed) {
    traceClosed(ctx, left);
    traceClosed(ctx, right);
    ctx.fill('evenodd');
    return;
  }
  tracePolyline(ctx, left);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fill();
}

/** A width profile that is thin at both ends and full in the middle, with a little tremor. */
export function taper(count, width, seed = 0) {
  return (i) => {
    const t = i / Math.max(1, count - 1);
    return width * (0.35 + 0.65 * Math.sin(Math.PI * t)) * (1 + 0.18 * noise(i * 0.7, seed));
  };
}
