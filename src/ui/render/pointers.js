// Blobs that have rolled out of the picture: an arrow at the edge of the
// screen points to each of them.

import { blobCentre } from '../../core/blob.js';
import { toScreen } from '../camera.js';
import { PALETTE } from './palette.js';

const EDGE = 34; // pixels from the edge of the screen to the arrow
const SIZE = 13;

function clamp(value, least, most) {
  return Math.min(most, Math.max(least, value));
}

function drawPointer(ctx, at, towards) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(Math.atan2(towards.y - at.y, towards.x - at.x));
  ctx.fillStyle = PALETTE.plum;
  ctx.strokeStyle = PALETTE.pole;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(SIZE, 0);
  ctx.lineTo(-SIZE * 0.7, SIZE * 0.8);
  ctx.lineTo(-SIZE * 0.3, 0);
  ctx.lineTo(-SIZE * 0.7, -SIZE * 0.8);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** Where on the screen the blobs out of view are pointed to: [{ at, towards }]. */
export function pointers(view, world) {
  return world.blobs
    .map((blob) => blobCentre(blob))
    .map((centre) => toScreen(view, centre.x, centre.y))
    .map((towards) => ({ towards, at: { x: clamp(towards.x, EDGE, view.width - EDGE), y: clamp(towards.y, EDGE, view.height - EDGE) } }))
    .filter(({ at, towards }) => at.x !== towards.x || at.y !== towards.y);
}

export function drawPointers(ctx, view, world) {
  for (const { at, towards } of pointers(view, world)) drawPointer(ctx, at, towards);
}
