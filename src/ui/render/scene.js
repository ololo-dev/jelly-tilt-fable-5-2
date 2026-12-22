// One picture of the world: the upright sky, then the level leaning with
// the tilt so that gravity pulls down the screen.

import { enterWorld, toScreen } from '../camera.js';
import { FLAG_HEIGHT } from '../../core/world.js';
import { drawConfetti, drawFlag } from './flag.js';
import { drawIsland } from './island.js';
import { drawJubs } from './jub.js';
import { drawSky } from './sky.js';
import { drawProps } from './props.js';
import { drawPointers } from './pointers.js';
import { drawPull } from './pull.js';
import { drawThings } from './things.js';

/**
 * `look` is what only the picture knows: { seconds, bones, sinceFinish, calm, face }.
 * `sinceFinish` is null until the flag is reached; `face(blob)` is what a blob shows. A calm picture is for
 * less motion: the view is upright, the clouds and the confetti are still,
 * and the pull of gravity is drawn as an arrow under every blob.
 */
export function drawScene(ctx, view, world, look) {
  drawSky(ctx, view, look.calm ? 0 : look.seconds);
  ctx.save();
  enterWorld(ctx, view);
  drawThings(ctx, world, look.seconds, 'behind');
  drawIsland(ctx, world, look.seconds);
  drawThings(ctx, world, look.seconds, 'front');
  drawProps(ctx, world, look.seconds);
  drawFlag(ctx, world.flag, look.seconds);
  drawJubs(ctx, world, view.angle, look);
  if (look.calm) drawPull(ctx, world);
  ctx.restore();
  drawPointers(ctx, view, world);
  if (look.sinceFinish !== null && !look.calm) {
    drawConfetti(ctx, toScreen(view, world.flag.x, world.flag.y + FLAG_HEIGHT), look.sinceFinish);
  }
}
