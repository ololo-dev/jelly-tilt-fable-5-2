// Dollop, drawn on the screen: the jam body over the ring of the soft body,
// lit from the upper left, with seeds that go round as it rolls and a face
// that floats on the core and stays upright.

import { centreOf, coreOf, restRadiusOf } from '../rules/softbody.js';
import { heightAt } from '../rules/terrain.js';
import { project } from './camera.js';
import { brushStroke, clamp, noise, smoothRing, traceClosed } from './ink.js';
import { PALETTE } from './palette.js';

/** The light comes from the upper left of the screen; shade falls to the lower right. */
const SHADE = [0.6, 0.8];
/** The outline is redrawn this many times a second, like a held drawing on threes. */
const BOIL_HZ = 8;
/** Seeds in the jam: which ring point each follows and how far out from the centre it sits. */
const SEEDS = [[1, 0.62], [5, 0.5], [9, 0.7], [13, 0.48], [17, 0.66], [21, 0.55], [3, 0.3], [15, 0.28]];

/* ---------- the body ---------- */

function screenRing(camera, blob) {
  const xs = new Float64Array(blob.n);
  const ys = new Float64Array(blob.n);
  for (let i = 0; i < blob.n; i++) [xs[i], ys[i]] = project(camera, blob.x[i], blob.y[i]);
  return { xs, ys };
}

function traceShifted(ctx, outline, dx, dy) {
  traceClosed(ctx, outline.map(([x, y]) => [x + dx, y + dy]));
}

// Everything inside the body except the body moved by (dx, dy): a crescent along one side.
function fillCrescent(ctx, outline, centre, size, dx, dy) {
  ctx.beginPath();
  ctx.rect(centre[0] - size, centre[1] - size, size * 2, size * 2);
  traceShifted(ctx, outline, dx, dy);
  ctx.fill('evenodd');
}

function drawSeeds(ctx, ring, centre, size) {
  ctx.fillStyle = PALETTE.blobLight;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  for (const [index, out] of SEEDS) {
    const dx = ring.xs[index] - centre[0];
    const dy = ring.ys[index] - centre[1];
    const x = centre[0] + dx * out;
    const y = centre[1] + dy * out;
    ctx.moveTo(x, y);
    ctx.ellipse(x, y, size * 0.03, size * 0.016, Math.atan2(dy, dx), 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawShine(ctx, centre, size) {
  const x = centre[0] - size * 0.2;
  const y = centre[1] - size * 0.27;
  ctx.fillStyle = PALETTE.blobShine;
  ctx.beginPath();
  ctx.ellipse(x, y, size * 0.105, size * 0.05, -0.65, 0, Math.PI * 2);
  ctx.moveTo(x + size * 0.17, y - size * 0.075);
  ctx.arc(x + size * 0.145, y - size * 0.075, size * 0.025, 0, Math.PI * 2);
  ctx.fill();
}

function drawBody(ctx, outline, ring, centre, size) {
  ctx.save();
  ctx.beginPath();
  traceClosed(ctx, outline);
  ctx.fillStyle = PALETTE.blob;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = PALETTE.blobShade;
  fillCrescent(ctx, outline, centre, size, -size * SHADE[0] * 0.16, -size * SHADE[1] * 0.16);
  ctx.fillStyle = PALETTE.blobLight;
  ctx.globalAlpha = 0.55;
  fillCrescent(ctx, outline, centre, size, size * SHADE[0] * 0.07, size * SHADE[1] * 0.07);
  ctx.globalAlpha = 1;
  drawSeeds(ctx, ring, centre, size);
  drawShine(ctx, centre, size);
  ctx.restore();
}

// The contour: heavier on the shaded side, trembling a little from drawing to drawing.
function drawContour(ctx, outline, centre, size, time) {
  const drawing = Math.floor(time * BOIL_HZ);
  ctx.fillStyle = PALETTE.ink;
  brushStroke(ctx, outline, (i) => {
    const dx = outline[i][0] - centre[0];
    const dy = outline[i][1] - centre[1];
    const shaded = Math.max(0, (dx * SHADE[0] + dy * SHADE[1]) / (Math.hypot(dx, dy) || 1));
    return size * (0.032 + 0.03 * shaded) * (1 + 0.14 * noise(i * 0.4, drawing));
  }, true);
}

// A soft shadow on the ground straight under the blob: darker and wider the closer the blob is.
function drawContactShadow(ctx, camera, terrain, blob, size) {
  const c = centreOf(blob);
  const floor = heightAt(terrain, c.x);
  const nearness = clamp(1 - (c.y - floor - 0.8 * blob.radius) / 2.6, 0, 1);
  if (nearness === 0 || !Number.isFinite(floor)) return;
  const rise = heightAt(terrain, c.x + 0.1) - heightAt(terrain, c.x - 0.1);
  const slope = Math.abs(rise) < 0.15 ? Math.atan2(rise, 0.2) : 0;
  const [x, y] = project(camera, c.x, floor - 0.06);
  ctx.fillStyle = PALETTE.ink;
  ctx.globalAlpha = 0.3 * nearness;
  ctx.beginPath();
  ctx.ellipse(x, y, size * (0.3 + 0.28 * nearness), Math.min(size, camera.scale) * 0.07, camera.tilt - slope, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/* ---------- the face ---------- */

// An eye: open it is a white oval with a pupil that looks where the blob is going;
// shut it is one curved line, bent up when happy and down when wincing.
function drawEye(ctx, x, y, u, face) {
  const open = face.eye;
  if (open < 0.22) {
    ctx.beginPath();
    ctx.moveTo(x - u * 0.07, y);
    ctx.quadraticCurveTo(x, y + u * (0.05 - 0.13 * face.happy), x + u * 0.07, y);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = PALETTE.eye;
  ctx.beginPath();
  ctx.ellipse(x, y, u * 0.066, u * 0.09 * open, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const px = x + face.gazeX * u * 0.024;
  const py = y + face.gazeY * u * 0.03;
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.ellipse(px, py, u * 0.036, u * 0.054 * Math.min(1, open), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.eye;
  ctx.beginPath();
  ctx.arc(px - u * 0.012, py - u * 0.02, u * 0.013, 0, Math.PI * 2);
  ctx.fill();
}

// The mouth: a line that curves with the mood. It opens into a round "o" when
// surprised and into a grin, flat on top with a tongue, when happy.
function drawMouth(ctx, u, face) {
  const y = u * 0.12;
  const half = u * (0.05 + 0.03 * Math.max(0, face.smile));
  ctx.beginPath();
  if (face.mouth < 0.15) {
    ctx.moveTo(-half, y);
    ctx.quadraticCurveTo(0, y + u * 0.055 * face.smile, half, y);
    ctx.stroke();
    return;
  }
  const drop = u * 0.1 * face.mouth;
  if (face.smile > 0.4) {
    ctx.moveTo(-half, y);
    ctx.bezierCurveTo(-half, y + drop * 1.5, half, y + drop * 1.5, half, y);
    ctx.closePath();
  } else {
    ctx.ellipse(0, y + drop * 0.4, half * 0.62, drop * 0.62, 0, 0, Math.PI * 2);
  }
  ctx.fillStyle = PALETTE.blobDeep;
  ctx.fill();
  ctx.stroke();
  if (face.smile <= 0.4) return;
  ctx.fillStyle = PALETTE.blobLight;
  ctx.beginPath();
  ctx.ellipse(0, y + drop * 0.92, half * 0.42, drop * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCheeks(ctx, u) {
  ctx.fillStyle = PALETTE.blobLight;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.ellipse(-u * 0.26, u * 0.07, u * 0.055, u * 0.032, 0, 0, Math.PI * 2);
  ctx.ellipse(u * 0.26, u * 0.07, u * 0.055, u * 0.032, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawFace(ctx, at, size, face) {
  ctx.save();
  ctx.translate(at[0] + face.gazeX * size * 0.05, at[1] + face.gazeY * size * 0.035);
  ctx.rotate(face.lean);
  ctx.scale(face.wide, face.tall);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = size * 0.02;
  ctx.lineCap = 'round';
  drawCheeks(ctx, size);
  drawEye(ctx, -size * 0.135, -size * 0.04, size, face);
  drawEye(ctx, size * 0.135, -size * 0.04, size, face);
  drawMouth(ctx, size, face);
  ctx.restore();
}

// The features do not grow as fast as the body: a big blob has a small face in a lot of jam.
function faceSizeOf(blob, size) {
  return size / Math.pow(blob.size, 0.22);
}

/**
 * Draw a blob in screen pixels (call outside enterWorld).
 * @param {import('../rules/terrain.js').Terrain} terrain
 * @param {import('../rules/softbody.js').Blob} blob
 * @param {import('./actor.js').Face} face  the pose of the face this frame
 */
export function drawBlob(ctx, camera, terrain, blob, face, time) {
  const size = restRadiusOf(blob) * 2 * camera.scale;
  const ring = screenRing(camera, blob);
  const outline = smoothRing(ring.xs, ring.ys, blob.n);
  const c = centreOf(blob);
  const core = coreOf(blob);
  const centre = project(camera, c.x, c.y);
  drawContactShadow(ctx, camera, terrain, blob, size);
  drawBody(ctx, outline, ring, centre, size);
  drawContour(ctx, outline, centre, Math.sqrt(size * camera.scale), time);
  drawFace(ctx, project(camera, (c.x + core.x) / 2, (c.y + core.y) / 2), faceSizeOf(blob, size), face);
}

/**
 * A blob that is out of view: a small arrow at the edge of the screen, pointing to where it is.
 * @returns {boolean} true when the arrow was needed
 */
export function drawPointer(ctx, camera, blob) {
  const c = centreOf(blob);
  const [x, y] = project(camera, c.x, c.y);
  const margin = 26;
  const px = clamp(x, margin, camera.width - margin);
  const py = clamp(y, margin + 44, camera.height - margin);
  if (px === x && py === y) return false;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(y - py, x - px));
  ctx.fillStyle = PALETTE.blob;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(2, -9);
  ctx.arc(-6, 0, 9, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(2, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  return true;
}
