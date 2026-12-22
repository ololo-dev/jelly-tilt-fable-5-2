// The berries of a level: small raspberries that hang in the air on a leafy
// stalk and bob, each to its own beat. (Call inside enterWorld: metres, y up.)

import { BERRY_RADIUS } from '../rules/constants.js';
import { PALETTE } from './palette.js';

/** The drupelets of one berry: where each bead sits, in berry radii. */
const BEADS = [[-0.42, 0.3], [0.38, 0.34], [0, 0.42], [-0.5, -0.18], [0.48, -0.14], [0, -0.05], [-0.22, -0.6], [0.24, -0.58]];

function drawLeaves(ctx, r) {
  ctx.fillStyle = PALETTE.leaf;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = r * 0.14;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, r * 0.75);
  ctx.quadraticCurveTo(-r * 1.0, r * 1.5, -r * 0.95, r * 0.65);
  ctx.quadraticCurveTo(-r * 0.4, r * 0.95, 0, r * 0.75);
  ctx.quadraticCurveTo(r * 0.5, r * 1.6, r * 1.0, r * 0.8);
  ctx.quadraticCurveTo(r * 0.5, r * 0.9, 0, r * 0.75);
  ctx.fill();
  ctx.stroke();
}

function drawBerry(ctx, berry, index, time) {
  const r = BERRY_RADIUS;
  const bob = 0.05 * Math.sin(time * 2.2 + index * 1.9);
  ctx.save();
  ctx.translate(berry.x, berry.y + bob);
  ctx.rotate(0.12 * Math.sin(time * 1.4 + index));
  ctx.fillStyle = PALETTE.berry;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = r * 0.16;
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, r * 0.45);
  ctx.bezierCurveTo(-r * 1.1, -r * 0.6, -r * 0.3, -r * 1.15, 0, -r * 1.15);
  ctx.bezierCurveTo(r * 0.3, -r * 1.15, r * 1.1, -r * 0.6, r * 0.95, r * 0.45);
  ctx.bezierCurveTo(r * 0.6, r * 0.95, -r * 0.6, r * 0.95, -r * 0.95, r * 0.45);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.berryShade;
  ctx.beginPath();
  for (const [x, y] of BEADS) {
    ctx.moveTo(x * r + r * 0.17, y * r - r * 0.05);
    ctx.arc(x * r + r * 0.05, y * r - r * 0.05, r * 0.17, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = PALETTE.blobShine;
  ctx.beginPath();
  ctx.ellipse(-r * 0.4, r * 0.25, r * 0.2, r * 0.11, 0.6, 0, Math.PI * 2);
  ctx.fill();
  drawLeaves(ctx, r);
  ctx.restore();
}

/** Draw every berry that has not been eaten. */
export function drawBerries(ctx, berries, time) {
  berries.forEach((berry, index) => {
    if (!berry.eaten) drawBerry(ctx, berry, index, time);
  });
}
