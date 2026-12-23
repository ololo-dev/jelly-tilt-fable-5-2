// The creatures as they are drawn: four small figures in the quiet tones of their
// region, each with the pose its habit has put it in (ducked, in the air, craning,
// crawling) and an eye that looks where it looks.

import { heightAt } from '../rules/terrain.js';
import { clamp } from './ink.js';
import { PALETTE } from './palette.js';

const INK = PALETTE.ink;

/**
 * Where a creature's pupils sit in its own drawing, which is mirrored when it faces left:
 * the look is kept in the level's frame, so that the eyes are on the blob whichever way it faces.
 */
export function pupilOf(creature) {
  return { x: creature.look.x * creature.facing, y: creature.look.y };
}

function eye(ctx, x, y, r, pupil) {
  ctx.fillStyle = PALETTE.eye;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + pupil.x * r * 0.45, y + pupil.y * r * 0.45, r * 0.48, 0, Math.PI * 2);
  ctx.fill();
}

const DRAW = {
  // A round body that sinks into the ground under a leaf; eyes on top until it is down.
  tuck(ctx, creature, tones) {
    const up = 0.26 * (1 - creature.hide) * (1 - 0.25 * creature.cling) + creature.lift;
    ctx.fillStyle = tones.fur;
    ctx.beginPath();
    ctx.ellipse(0, up * 0.5, 0.2 + 0.03 * creature.cling, Math.max(0.02, up * 0.62), 0, 0, Math.PI, true);
    ctx.ellipse(0, up * 0.5, 0.2 + 0.03 * creature.cling, Math.max(0.02, up * 0.62), 0, Math.PI, 0, true);
    ctx.fill();
    ctx.stroke();
    if (creature.hide < 0.55) {
      const wide = 1 + 0.5 * Math.min(1, creature.startle * 2);
      eye(ctx, -0.075, up * 0.72, 0.05 * wide, pupilOf(creature));
      eye(ctx, 0.075, up * 0.72, 0.05 * wide, pupilOf(creature));
    }
    const tremble = creature.hide > 0.6 ? 0.012 * Math.sin(creature.clock * 31) : 0;
    ctx.fillStyle = tones.leaf;
    ctx.beginPath();
    ctx.moveTo(-0.24, up + 0.03 + tremble);
    ctx.quadraticCurveTo(0, up + 0.2 + tremble, 0.27, up + 0.06 - tremble);
    ctx.quadraticCurveTo(0.02, up + 0.02, -0.24, up + 0.03 + tremble);
    ctx.fill();
    ctx.stroke();
  },
  // A small body with two wings: folded on the ground, beating in the air.
  flit(ctx, creature, tones) {
    const flying = creature.hide;
    const beat = flying > 0.05 ? Math.sin(creature.clock * 34) : -0.75;
    ctx.fillStyle = tones.wing;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 0.03, 0.13);
      ctx.quadraticCurveTo(side * 0.26, 0.2 + 0.2 * beat, side * (0.2 - 0.08 * flying), 0.1 + 0.12 * beat);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = tones.fur;
    ctx.beginPath();
    ctx.ellipse(0, 0.1, 0.1, 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    eye(ctx, 0.05, 0.12, 0.034, pupilOf(creature));
  },
  // Two legs, a round body, a long neck that leans to where the eye looks, one big eye.
  gawp(ctx, creature, tones) {
    const step = Math.sin(creature.walked * 9);
    const body = 0.36 + creature.lift - 0.05 * creature.cling;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 0.06, body - 0.1);
      ctx.lineTo(side * 0.07 + 0.05 * side * step, Math.max(0, side * step) * 0.06 + creature.lift * 0.5);
    }
    ctx.stroke();
    ctx.fillStyle = tones.fur;
    ctx.beginPath();
    ctx.ellipse(0, body, 0.15, 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const headX = 0.1 + 0.16 * Math.abs(creature.look.x);
    const headY = body + 0.36 + 0.1 * creature.look.y;
    ctx.beginPath();
    ctx.moveTo(0.06, body + 0.1);
    ctx.quadraticCurveTo(0.02, body + 0.3, headX, headY - 0.06);
    ctx.stroke();
    ctx.fillStyle = tones.furLight;
    ctx.beginPath();
    ctx.arc(headX, headY, 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    eye(ctx, headX + 0.02, headY, 0.075 * (1 + 0.3 * Math.min(1, creature.startle * 2)), pupilOf(creature));
  },
  // A house on a soft foot; a head on stalks that draws in when the world gets rough.
  dawdle(ctx, creature, tones) {
    const out = 1 - creature.hide;
    const lift = creature.lift;
    ctx.fillStyle = tones.furLight;
    ctx.beginPath();
    ctx.ellipse(0.04 * out, 0.035 + lift, 0.2 + 0.06 * out, 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (out > 0.2) {
      ctx.beginPath();
      for (const dx of [0.2, 0.27]) {
        ctx.moveTo(dx * out, 0.06 + lift);
        ctx.lineTo(dx * out + 0.03, 0.06 + lift + 0.13 * out);
      }
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      for (const dx of [0.2, 0.27]) ctx.arc(dx * out + 0.03, 0.06 + lift + 0.13 * out, 0.022, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = tones.fur;
    ctx.beginPath();
    ctx.arc(-0.04, 0.2 + lift, 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-0.04, 0.2 + lift, 0.09, 0.4, 4.6);
    ctx.stroke();
  },
};

/**
 * Draw the creatures, in the level's own metres (call inside enterWorld, before the blobs:
 * a creature never hides a blob).
 * @param {import('../rules/terrain.js').Terrain} terrain
 * @param {import('./regions.js').Region} region
 */
export function drawCreatures(ctx, creatures, terrain, span, region) {
  ctx.lineWidth = 0.03;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  for (const creature of creatures) {
    const x = clamp(creature.x + creature.slide, creature.range[0] - 0.6, creature.range[1] + 0.6);
    if (x < span.min || x > span.max) continue;
    ctx.save();
    ctx.translate(x + creature.air.x, heightAt(terrain, creature.x) + creature.air.y);
    ctx.scale(creature.facing, 1);
    DRAW[creature.kind](ctx, creature, region.tones);
    ctx.restore();
  }
}
