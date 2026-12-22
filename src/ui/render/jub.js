// Jub, the drop of plum jelly. The outline goes through the real ring
// points of the soft body; the face floats inside and stays upright on the
// screen while the body, and the leaf on it, roll. What the face shows is
// the blob's mood: each blob has its own.

import { blobCentre, SPRINGS } from '../../core/blob.js';
import { PALETTE } from './palette.js';

const EYE_APART = 0.14;
const SPRING_LOOKS = [
  { width: 0.03, alpha: 0.95 }, // edges
  { width: 0.016, alpha: 0.4 }, // braces
  { width: 0.01, alpha: 0.1 }, // struts
];

/** A closed smooth curve through every point (Catmull-Rom as Béziers). */
function traceOutline(ctx, points) {
  const at = (i) => points[(i + points.length) % points.length];
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 0; i < points.length; i++) {
    const [before, from, to, after] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    ctx.bezierCurveTo(
      from.x + (to.x - before.x) / 6,
      from.y + (to.y - before.y) / 6,
      to.x - (after.x - from.x) / 6,
      to.y - (after.y - from.y) / 6,
      to.x,
      to.y,
    );
  }
  ctx.closePath();
}

/**
 * A frame that is upright on the screen whatever the tilt: `place(u, v)` is
 * the level point u metres right and v metres up of the centre, as seen.
 */
function uprightFrame(centre, angle, scale) {
  const cos = Math.cos(angle) * scale;
  const sin = Math.sin(angle) * scale;
  return {
    place: (u, v) => [centre.x + u * cos - v * sin, centre.y + u * sin + v * cos],
    seen: (x, y) => [(x * cos + y * sin) / scale, (-x * sin + y * cos) / scale],
    scale,
  };
}

/** A filled round spot at (u, v) of the frame; sizes are for a single and grow with the blob. */
function spot(ctx, frame, u, v, radius, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(...frame.place(u, v), radius * frame.scale, 0, Math.PI * 2);
  ctx.fill();
}

/** A stroke through points of the frame: two make a line, three a curve bent towards the middle one. */
function stroke(ctx, frame, from, bend, to) {
  ctx.beginPath();
  ctx.moveTo(...frame.place(...from));
  if (to) ctx.quadraticCurveTo(...frame.place(...bend), ...frame.place(...to));
  else ctx.lineTo(...frame.place(...bend));
  ctx.stroke();
}

function drawBody(ctx, blob, frame) {
  const glow = ctx.createRadialGradient(...frame.place(-0.14, 0.2), 0.04 * frame.scale, ...frame.place(0, 0), 0.72 * frame.scale);
  glow.addColorStop(0, PALETTE.plumLight);
  glow.addColorStop(0.55, PALETTE.plum);
  glow.addColorStop(1, PALETTE.plumDark);
  traceOutline(ctx, blob.points);
  ctx.fillStyle = glow;
  ctx.fill();
  ctx.strokeStyle = PALETTE.plumDark;
  ctx.lineWidth = 0.05;
  ctx.stroke();
}

/** The leaf grows from one ring point, so it goes round as the body rolls. */
function drawLeaf(ctx, blob, centre) {
  const root = blob.points[blob.points.length / 2];
  const out = { x: root.x - centre.x, y: root.y - centre.y };
  const long = Math.hypot(out.x, out.y);
  const up = [out.x / long, out.y / long];
  const tip = [root.x + up[0] * 0.14, root.y + up[1] * 0.14];
  const along = (side, rise) => [tip[0] - up[1] * side + up[0] * rise, tip[1] + up[0] * side + up[1] * rise];
  ctx.strokeStyle = PALETTE.mossShade;
  ctx.lineWidth = 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(root.x, root.y);
  ctx.lineTo(...tip);
  ctx.stroke();
  ctx.fillStyle = PALETTE.moss;
  ctx.beginPath();
  ctx.moveTo(...tip);
  ctx.quadraticCurveTo(...along(0.12, 0.16), ...along(0.3, 0.05));
  ctx.quadraticCurveTo(...along(0.14, -0.06), ...tip);
  ctx.fill();
}

/** The eyes: each is drawn at u, looking along `look` (on the screen, about 1 long). */
const EYES = {
  open(ctx, frame, u, look, white = 0.09, pupil = 0.05) {
    spot(ctx, frame, u, 0.06, white, '#ffffff');
    spot(ctx, frame, u + look[0] * 0.035, 0.06 + look[1] * 0.035, pupil, PALETTE.ink);
    spot(ctx, frame, u + look[0] * 0.035 - 0.02, 0.085 + look[1] * 0.035, 0.016, '#ffffff');
  },
  wide: (ctx, frame, u, look) => EYES.open(ctx, frame, u, look, 0.11, 0.04),
  happy: (ctx, frame, u) => stroke(ctx, frame, [u - 0.07, 0.04], [u, 0.14], [u + 0.07, 0.04]),
  sleepy: (ctx, frame, u) => stroke(ctx, frame, [u - 0.07, 0.07], [u, 0.01], [u + 0.07, 0.07]),
  /** Screwed shut: a wedge that points at the nose. */
  tight(ctx, frame, u) {
    const out = Math.sign(u) * 0.07;
    stroke(ctx, frame, [u + out, 0.11], [u - out, 0.06]);
    stroke(ctx, frame, [u + out, 0.01], [u - out, 0.06]);
  },
  cross(ctx, frame, u) {
    stroke(ctx, frame, [u - 0.06, 0.12], [u + 0.06, 0]);
    stroke(ctx, frame, [u - 0.06, 0], [u + 0.06, 0.12]);
  },
};

/** The mouths, all a little under the eyes. */
const MOUTHS = {
  smile: (ctx, frame) => stroke(ctx, frame, [-0.06, -0.1], [0, -0.17], [0.06, -0.1]),
  grin: (ctx, frame) => stroke(ctx, frame, [-0.11, -0.08], [0, -0.24], [0.11, -0.08]),
  flat: (ctx, frame) => stroke(ctx, frame, [-0.07, -0.13], [0.07, -0.13]),
  oh: (ctx, frame) => spot(ctx, frame, 0, -0.13, 0.045, PALETTE.ink),
  yawn: (ctx, frame) => spot(ctx, frame, 0, -0.15, 0.075, PALETTE.ink),
  /** Open wide on a berry: a dark mouth with the berry's red in it. */
  chomp(ctx, frame) {
    spot(ctx, frame, 0, -0.14, 0.085, PALETTE.ink);
    spot(ctx, frame, 0, -0.17, 0.045, PALETTE.berry);
  },
  wavy(ctx, frame) {
    stroke(ctx, frame, [-0.09, -0.13], [-0.045, -0.08], [0, -0.13]);
    stroke(ctx, frame, [0, -0.13], [0.045, -0.18], [0.09, -0.13]);
  },
};

/** What each feeling looks like: [eyes, mouth, how much bigger the blush is]. */
const FACES = {
  roll: ['open', 'smile', 1],
  look: ['open', 'smile', 1],
  doze: ['sleepy', 'yawn', 1],
  fly: ['wide', 'oh', 1],
  land: ['tight', 'flat', 1.2],
  squeezed: ['tight', 'wavy', 1.5],
  push: ['open', 'wavy', 1.5],
  brace: ['happy', 'flat', 1.2],
  berry: ['happy', 'chomp', 1.3],
  gather: ['happy', 'grin', 1.3],
  split: ['wide', 'oh', 1],
  sting: ['cross', 'wavy', 1],
};

/** The face floats in the jelly: it sits where the body's wobble has swung it, upright on the screen. */
function drawFace(ctx, frame, face) {
  const [eyes, mouth, blush] = FACES[face.kind];
  const look = frame.seen(face.gaze.x, face.gaze.y);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.035 * frame.scale;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const u = side * EYE_APART + look[0] * 0.05;
    spot(ctx, frame, u + side * 0.11, -0.07, 0.06 * blush, PALETTE.blush);
    EYES[face.blink && eyes === 'open' ? 'happy' : eyes](ctx, frame, u, look);
  }
  MOUTHS[mouth](ctx, frame);
}

/** The charge of a bump, as a ring that closes around the blob. */
function drawCharge(ctx, centre, charge, scale) {
  if (charge <= 0) return;
  ctx.strokeStyle = PALETTE.flag;
  ctx.lineWidth = 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, 0.82 * scale, Math.PI / 2, Math.PI / 2 - charge * Math.PI * 2, true);
  ctx.stroke();
}

/** The soft body laid bare: every spring and every ring point. */
function drawBones(ctx, blob) {
  const perKind = SPRINGS.length / SPRING_LOOKS.length;
  ctx.strokeStyle = '#ffffff';
  SPRINGS.forEach((spring, i) => {
    const look = SPRING_LOOKS[Math.floor(i / perKind)];
    const [a, b] = [blob.points[spring.a], blob.points[spring.b]];
    ctx.globalAlpha = look.alpha;
    ctx.lineWidth = look.width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.flag;
  for (const point of blob.points) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawJub(ctx, world, blob, angle, look) {
  const centre = blobCentre(blob);
  const face = look.face(blob);
  const swung = { x: centre.x + face.jiggle.x * blob.scale, y: centre.y + face.jiggle.y * blob.scale };
  drawLeaf(ctx, blob, centre);
  drawBody(ctx, blob, uprightFrame(centre, angle, blob.scale));
  if (look.bones) drawBones(ctx, blob);
  else drawFace(ctx, uprightFrame(swung, angle, blob.scale), face);
  drawCharge(ctx, centre, world.charge, blob.scale);
}

/** Every blob in the level, each with a face of its own: `look.face(blob)` says what it shows (see ../mood.js). */
export function drawJubs(ctx, world, angle, look) {
  for (const blob of world.blobs) drawJub(ctx, world, blob, angle, look);
}
