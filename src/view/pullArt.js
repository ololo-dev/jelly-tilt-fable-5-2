// The pull of gravity, shown when the level is drawn upright (less motion): a dial
// with an arrow at the top of the picture and a small arrow on every blob.

import { centreOf } from '../rules/softbody.js';
import { project } from './camera.js';
import { PALETTE } from './palette.js';

/** Where the dial that shows the pull of gravity sits, and how big it is, CSS pixels. */
const DIAL = { y: 118, radius: 27 };

function arrow(ctx, x, y, dx, dy, length, width) {
  const tipX = x + dx * length;
  const tipY = y + dy * length;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tipX, tipY);
  ctx.moveTo(tipX - (dx * 2.2 + dy * 1.6) * width, tipY - (dy * 2.2 - dx * 1.6) * width);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX - (dx * 2.2 - dy * 1.6) * width, tipY - (dy * 2.2 + dx * 1.6) * width);
  ctx.stroke();
}

/**
 * Less motion: the level is drawn upright, so the pull of gravity is shown another way.
 * A dial at the top holds an arrow that points where gravity pulls, and every blob
 * carries a small arrow of its own.
 */
export function drawPull(ctx, camera, world, blobs) {
  const pull = { x: Math.sin(world.tilt), y: Math.cos(world.tilt) };
  const x = camera.width / 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, DIAL.y, DIAL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Straight down, for comparison: a mark on the rim.
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, DIAL.y + DIAL.radius - 7);
  ctx.lineTo(x, DIAL.y + DIAL.radius);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.blobShade;
  arrow(ctx, x - pull.x * 14, DIAL.y - pull.y * 14, pull.x, pull.y, 30, 4.5);
  ctx.strokeStyle = PALETTE.ink;
  ctx.globalAlpha = 0.75;
  for (const blob of blobs) {
    const c = centreOf(blob);
    const [bx, by] = project(camera, c.x, c.y);
    const from = blob.radius * camera.scale + 7;
    arrow(ctx, bx + pull.x * from, by + pull.y * from, pull.x, pull.y, 14 + 26 * Math.abs(pull.x), 3);
  }
  ctx.globalAlpha = 1;
}
