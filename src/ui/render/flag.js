// The flag on its pole, and the confetti that falls when the blob reaches it.

import { FLAG_HEIGHT } from '../../core/world.js';
import { chance, PALETTE } from './palette.js';

const PENNANT = { length: 1, depth: 0.6 };
const CONFETTI = { pieces: 48, seconds: 3.5, gravity: 520 }; // pixels/s² down the screen

function drawPennant(ctx, flag, seconds) {
  const top = flag.y + FLAG_HEIGHT - 0.06;
  const flutter = 0.06 * Math.sin(seconds * 5);
  ctx.fillStyle = PALETTE.flag;
  ctx.beginPath();
  ctx.moveTo(flag.x, top);
  ctx.quadraticCurveTo(flag.x - PENNANT.length / 2, top + flutter, flag.x - PENNANT.length, top - PENNANT.depth / 2 - flutter);
  ctx.quadraticCurveTo(flag.x - PENNANT.length / 2, top - PENNANT.depth / 2 - flutter, flag.x, top - PENNANT.depth);
  ctx.fill();
}

export function drawFlag(ctx, flag, seconds) {
  drawPennant(ctx, flag, seconds);
  ctx.strokeStyle = PALETTE.pole;
  ctx.lineWidth = 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(flag.x, flag.y);
  ctx.lineTo(flag.x, flag.y + FLAG_HEIGHT);
  ctx.stroke();
}

function drawPiece(ctx, origin, n, seconds) {
  const angle = Math.PI * (1.15 + 0.7 * chance(n));
  const speed = 160 + 300 * chance(n + 50);
  const x = origin.x + Math.cos(angle) * speed * seconds;
  const y = origin.y + Math.sin(angle) * speed * seconds + (CONFETTI.gravity * seconds * seconds) / 2;
  ctx.fillStyle = PALETTE.bloom[n % PALETTE.bloom.length];
  ctx.fillRect(x, y, 5 + 5 * chance(n + 9), 5 + 5 * chance(n + 19));
}

/** Screen-space confetti thrown from `origin`; it falls down the screen, as everything does. */
export function drawConfetti(ctx, origin, seconds) {
  if (seconds > CONFETTI.seconds) return;
  ctx.globalAlpha = 1 - seconds / CONFETTI.seconds;
  for (let n = 0; n < CONFETTI.pieces; n++) drawPiece(ctx, origin, n, seconds);
  ctx.globalAlpha = 1;
}
