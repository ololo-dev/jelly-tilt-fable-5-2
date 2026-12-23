// The flag at the end of a level: a pole and a cloth that waves, livelier when a
// blob has just come home.

import { FLAG_HEIGHT } from '../rules/constants.js';
import { brushStroke, noise, tracePolyline } from './ink.js';
import { PALETTE } from './palette.js';

function flagCloth(top, time, lively) {
  const upper = [];
  const lower = [];
  for (let s = 0; s <= 1.001; s += 0.125) {
    const wave = Math.sin(time * (4 + 4 * lively) - s * 5) * 0.09 * s * (1 + lively);
    upper.push([top[0] + s * 1.15, top[1] - s * 0.22 + wave]);
    lower.push([top[0] + s * 1.15, top[1] - 0.62 + s * 0.22 + wave]);
  }
  return [...upper, ...lower.reverse()];
}

/**
 * The flag on its pole (call inside enterWorld).
 * @param {number} cheer  0 while the level is being played, rising to 1 once it is finished
 */
export function drawFlag(ctx, scenery, time, cheer) {
  const { x, y } = scenery.flag;
  const top = [x, y + FLAG_HEIGHT];
  const cloth = flagCloth([x + 0.03, top[1] - 0.06], time, cheer);
  ctx.fillStyle = PALETTE.flag;
  ctx.beginPath();
  tracePolyline(ctx, cloth);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  brushStroke(ctx, cloth, (i) => 0.04 + 0.012 * noise(i, 9), true);
  ctx.lineCap = 'round';
  for (const [colour, width] of [[PALETTE.ink, 0.13], [PALETTE.paper, 0.05]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y - 0.05);
    ctx.lineTo(top[0], top[1]);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(top[0], top[1] + 0.05, 0.1, 0, Math.PI * 2);
  ctx.fill();
}
