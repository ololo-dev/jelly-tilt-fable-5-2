// What stands in a level from the start: stones, gates and berries.

import { PALETTE } from './palette.js';

const BERRY_SIZE = 0.24;

function drawStone(ctx, stone) {
  ctx.fillStyle = stone.opensFor ? PALETTE.gate : PALETTE.rock[1];
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.roundRect(stone.x, stone.y, stone.width, stone.height, 0.18);
  ctx.fill();
  ctx.stroke();
  if (stone.opensFor) drawPips(ctx, stone);
}

/** A gate shows how big a blob it gives way to: one pip for each single. */
function drawPips(ctx, stone) {
  ctx.fillStyle = PALETTE.plum;
  for (let i = 0; i < stone.opensFor; i++) {
    ctx.beginPath();
    ctx.arc(stone.x + stone.width / 2, stone.y + 0.45 + i * 0.42, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBerry(ctx, berry, seconds) {
  const y = berry.y + Math.sin(seconds * 2.4 + berry.x) * 0.05;
  ctx.fillStyle = PALETTE.berry;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.arc(berry.x, y, BERRY_SIZE, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.moss;
  ctx.beginPath();
  ctx.ellipse(berry.x + 0.08, y + BERRY_SIZE, 0.14, 0.07, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.cloud;
  ctx.beginPath();
  ctx.arc(berry.x - 0.08, y + 0.08, 0.05, 0, Math.PI * 2);
  ctx.fill();
}

/** The stones that still stand and the berries not yet eaten. */
export function drawProps(ctx, world, seconds) {
  for (const stone of world.terrain.stones) {
    if (!stone.open) drawStone(ctx, stone);
  }
  for (const berry of world.berries) {
    if (!berry.eaten) drawBerry(ctx, berry, seconds);
  }
}
