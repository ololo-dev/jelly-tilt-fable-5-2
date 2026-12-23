// A view that watches a world in tests: play it, answer its events, read what the picture holds.

import { STEP_HZ } from '../../src/rules/constants.js';
import { HOLDS, inputAt } from '../../src/rules/walkthrough.js';
import { makeWorld, stepWorld } from '../../src/rules/world.js';
import { answerEvents } from '../../src/view/answers.js';
import { updateView } from '../../src/view/renderer.js';
import { makeView, resizeView } from '../../src/view/view.js';
import { LEVEL_1 } from './drive.js';

/** Run world and view together the way the page does: steps, answers, then a frame. */
export function play(world, view, what, seconds) {
  for (let frame = 0; frame < seconds * 60; frame++) {
    for (let i = 0; i < STEP_HZ / 60; i++) {
      stepWorld(world, HOLDS[what]);
      answerEvents(view, world, world.events);
    }
    updateView(view, world, 1 / 60);
  }
}

export function viewOf(width = 1280, height = 720) {
  const view = makeView(LEVEL_1);
  resizeView(view, width, height);
  return view;
}

export const numbersOf = (view) => view.effects.particles.filter((p) => p.kind === 'number').map((p) => p.text);

/** A view on a level of the game, with a world of it played hands off for a while. */
export function watched(level, seconds, stopAt = () => false) {
  const world = makeWorld(level);
  const view = makeView(level);
  resizeView(view, 1280, 720);
  const seen = [];
  for (let frame = 0; frame < seconds * 60 && !stopAt(world, seen); frame++) {
    for (let i = 0; i < STEP_HZ / 60; i++) {
      stepWorld(world, inputAt(level.walkthrough, world.steps));
      answerEvents(view, world, world.events);
      seen.push(...world.events.map((event) => event.type));
    }
    updateView(view, world, 1 / 60);
  }
  return { world, view, seen };
}
