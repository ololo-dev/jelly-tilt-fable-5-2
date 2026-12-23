// One picture after another. Each picture of a level takes the fixed steps the
// clock owes, lets the drawing and the sound answer what happened in them, and
// draws. While the map or the tables are up, or the game is paused, the level
// waits: it owes nothing for the time it did not show.

import { DT, STEP_HZ } from '../rules/constants.js';
import { answerEvents } from '../view/answers.js';
import { drawView, updateView } from '../view/renderer.js';
import { makeClock } from './clock.js';

/** The view's own motion never jumps further than this in one frame, seconds. */
const MAX_FRAME = 0.1;
/** In demo mode the next level opens by itself this long after the last one is finished, seconds. */
const DEMO_PAUSE = 3.2;

/**
 * @param {object} game  the parts of the running game: ctx, session, stage, controls, store, tables,
 *   screens, hud, audio, pause, commands, and now(): the page's clock in seconds
 * @returns {{frame: (ms: number) => void, stoodStill: () => void, draw: () => void}}
 */
export function makeLoop(game) {
  const { ctx, session, stage, controls, store, tables, screens, hud, audio, pause, commands } = game;
  // A page that draws slowly catches up by the clock: up to a second of steps per picture.
  const clock = makeClock(DT, STEP_HZ);
  let lastFrame = null;
  let sinceFinish = 0;

  // The demo goes on to the next level by itself, so every level can be watched hands off.
  function demoOnward(dt) {
    sinceFinish = session.world.finished ? sinceFinish + dt : 0;
    if (session.mode === 'demo' && sinceFinish > DEMO_PAUSE) commands.next();
  }

  // The steps the clock owes. @returns everything that happened in them
  function advance(now, hands) {
    const happened = [];
    for (let steps = clock.stepsDue(now); steps > 0; steps--) {
      const events = session.step(hands);
      answerEvents(stage.view, session.world, events);
      happened.push(...events);
    }
    return happened;
  }

  const draw = () => drawView(ctx, stage.view, session.world);

  // One picture of the level, after the steps the clock owes.
  function play(now, dt) {
    const hands = controls.read();
    const before = session.progress;
    const happened = advance(now, hands);
    if (session.progress !== before) store.save(session.progress);
    audio.follow(session, happened, dt);
    tables.follow(dt);
    updateView(stage.view, session.world, dt);
    draw();
    hud.update(session, hands);
    demoOnward(dt);
  }

  // The level waits: the clock forgets the time, and what was tapped meanwhile is not kept for later.
  function wait() {
    clock.pause();
    controls.read();
    if (screens.now === 'map') audio.onMap(session.opened);
    else audio.rest();
  }

  const isPlaying = () => screens.now === 'level' && !tables.isBusy() && !pause.on;

  return {
    /** One picture. @param {number} ms  the page's clock */
    frame(ms) {
      const now = ms / 1000;
      const dt = Math.min(MAX_FRAME, now - (lastFrame ?? now));
      lastFrame = now;
      if (isPlaying()) play(now, dt);
      else wait();
      audio.frame();
      tables.board.tick(now);
    },
    /** The page stood still (hidden, or busy making the audio): it does not owe the steps it did not show. */
    stoodStill: () => clock.pause(game.now()),
    /** Draw the level as it stands: a level that waits is not drawn again by itself. */
    draw,
  };
}
