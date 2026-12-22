// Which way gravity pulls, drawn for players who asked for less motion:
// the level then stays upright on the screen, so an arrow under every blob
// leans instead, and grows with the tilt.

import { blobCentre } from '../../core/blob.js';
import { gravityFor } from '../../core/lean.js';
import { PALETTE } from './palette.js';

const GAP = 0.22; // metres between the blob and its arrow
const LENGTH = 0.75; // of the arrow, for a single
const HEAD = 0.2;

function drawArrow(ctx, from, along, length) {
  const tip = { x: from.x + along.x * length, y: from.y + along.y * length };
  const barb = (side) => [tip.x - along.x * HEAD - along.y * HEAD * side, tip.y - along.y * HEAD + along.x * HEAD * side];
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.moveTo(...barb(0.7));
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(...barb(-0.7));
  ctx.stroke();
}

/** An arrow from under each blob, along the pull of gravity, in the level's own frame. */
export function drawPull(ctx, world) {
  const pull = gravityFor(world.lean);
  const size = Math.hypot(pull.x, pull.y);
  const along = { x: pull.x / size, y: pull.y / size };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const blob of world.blobs) {
    const centre = blobCentre(blob);
    const reach = blob.scale / 2 + GAP;
    const from = { x: centre.x + along.x * reach, y: centre.y + along.y * reach };
    for (const [colour, width] of [[PALETTE.ink, 0.2], [PALETTE.flag, 0.1]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      drawArrow(ctx, from, along, LENGTH * blob.scale);
    }
  }
}
