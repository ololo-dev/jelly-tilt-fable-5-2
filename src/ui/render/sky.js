// The sky stays upright while the island leans in front of it.

import { chance, PALETTE } from './palette.js';

const CLOUDS = 7;
const CLOUD_DRIFT = 6; // pixels a second
const CLOUD_PARALLAX = 0.12; // of the camera's travel

function drawSun(ctx, view) {
  const radius = Math.min(view.width, view.height) * 0.11;
  const x = view.width * 0.8;
  const y = view.height * 0.2;
  ctx.fillStyle = PALETTE.sun;
  for (const [grow, alpha] of [[2.1, 0.18], [1.5, 0.28], [1, 0.95]]) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, radius * grow, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCloud(ctx, x, y, size) {
  ctx.beginPath();
  for (const [dx, dy, r] of [[-1.1, 0.1, 0.6], [-0.35, -0.25, 0.8], [0.5, -0.1, 0.7], [1.2, 0.15, 0.5]]) {
    ctx.moveTo(x + (dx + r) * size, y + dy * size);
    ctx.arc(x + dx * size, y + dy * size, r * size, 0, Math.PI * 2);
  }
  ctx.fill();
}

function drawClouds(ctx, view, seconds) {
  const span = view.width + 400;
  const slide = seconds * CLOUD_DRIFT - view.camera.x * view.scale * CLOUD_PARALLAX;
  ctx.fillStyle = PALETTE.cloud;
  ctx.globalAlpha = 0.7;
  for (let i = 1; i <= CLOUDS; i++) {
    const x = (((chance(i) * span + slide * (0.6 + chance(i + 40))) % span) + span) % span;
    drawCloud(ctx, x - 200, view.height * (0.06 + 0.62 * chance(i + 20)), 26 + 34 * chance(i + 60));
  }
  ctx.globalAlpha = 1;
}

export function drawSky(ctx, view, seconds) {
  const fade = ctx.createLinearGradient(0, 0, 0, view.height);
  fade.addColorStop(0, PALETTE.skyTop);
  fade.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, view.width, view.height);
  drawSun(ctx, view);
  drawClouds(ctx, view, seconds);
}
