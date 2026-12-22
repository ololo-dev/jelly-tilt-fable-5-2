// The whole level on a strip: where the blob is, and how far the flag.

import { blobCentre } from '../../core/blob.js';
import { FLAG_HEIGHT } from '../../core/world.js';
import { PALETTE } from './palette.js';

const MARGIN = 6; // pixels around the strip
const DOT = 2.6; // pixels: a blob on the strip
const WALL_SHOWN = 4; // metres of the end walls left off the top of the strip

export function drawMinimap(ctx, world, width, height) {
  const { terrain, flag } = world;
  const floor = terrain.lowest;
  const top = Math.max(...terrain.lines.flat().map(([, y]) => y)) - WALL_SHOWN;
  const scale = Math.min((width - 2 * MARGIN) / (terrain.maxX - terrain.minX), (height - 2 * MARGIN) / (top - floor));
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate((width - scale * (terrain.maxX - terrain.minX)) / 2, height - MARGIN);
  ctx.scale(scale, -scale);
  ctx.translate(-terrain.minX, -floor);
  ctx.fillStyle = PALETTE.ink;
  for (const line of terrain.lines) {
    ctx.beginPath();
    ctx.moveTo(line[0][0], floor - 1);
    for (const [x, y] of line) ctx.lineTo(x, y);
    ctx.lineTo(line.at(-1)[0], floor - 1);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.flag;
  ctx.fillRect(flag.x - 1 / scale, flag.y, 2 / scale, Math.max(FLAG_HEIGHT, 8 / scale));
  ctx.fillStyle = PALETTE.plum;
  for (const centre of world.blobs.map(blobCentre)) {
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, DOT / scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
