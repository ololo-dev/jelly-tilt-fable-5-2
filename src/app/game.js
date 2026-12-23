// Wires the rules, the drawing, the sound and the page together. startGame()
// takes the browser's window as an argument, so the whole game can also be
// started on a stand-in for it in the tests.

import { LEVELS } from '../rules/levels.js';
import { makeAudio } from './audio.js';
import { bindPage, commandsFor, makeForgetting } from './commands.js';
import { HUD_ELEMENTS, OVERLAYS, elementsBy } from './elements.js';
import { makeHud } from './hud.js';
import { makeControls } from './input.js';
import { makeLoop } from './loop.js';
import { makePause } from './pause.js';
import { makeScreens } from './screens.js';
import { makeSession } from './session.js';
import { snapshotOf } from './snapshot.js';
import { makeMotion, makeStage } from './stage.js';
import { makeStore } from './store.js';
import { makeTables } from './tables.js';

// The page's own storage, if it will give it.
function storageOf(window) {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

// What the address asks for: a level to open directly (?level=2, counted from 0 here) and demo mode (?demo).
function askedOf(window) {
  const params = new URLSearchParams(window.location.search);
  const level = Number(params.get('level'));
  return {
    level: params.has('level') ? Math.min(LEVELS.length, Math.max(1, Math.round(level) || 1)) - 1 : null,
    demo: params.has('demo'),
  };
}

// The parts of the game, made in the order they need one another.
function assemble(window, asked) {
  const { document } = window;
  const canvas = document.getElementById('world');
  const store = makeStore(storageOf(window));
  const session = makeSession(LEVELS, asked.level ?? 0, store.load());
  if (asked.level === null) session.goTo(session.opened - 1);
  const motion = makeMotion(window, store);
  const stage = makeStage(window, canvas, session, motion);
  stage.options = document.getElementById('options');
  const controls = makeControls();
  const screens = makeScreens(document, session, stage, controls);
  // Making the audio at the first touch can hold the page up for a moment: the level does not owe that moment.
  const audio = makeAudio(window, store, () => game.loop?.stoodStill());
  const game = {
    ctx: canvas.getContext('2d'),
    // The page's own clock, in seconds: the one its pictures are stamped with.
    now: () => (window.performance?.now() ?? 0) / 1000,
    store,
    session,
    motion,
    stage,
    controls,
    screens,
    audio,
    hud: makeHud({ root: document.body, ...elementsBy(document, HUD_ELEMENTS) }),
    forgetting: makeForgetting(document, session, store, screens),
    tables: makeTables(window, session, store, screens),
    // While the level waits the sound waits with it: its own clock stops, and goes on from the same moment.
    pause: makePause(document, (waiting) => audio.hold(waiting)),
  };
  game.commands = commandsFor(game);
  return game;
}

// What the page tells the game besides keys and touches: it was hidden, it was resized.
function listen(window, game, loop) {
  const { document } = window;
  document.addEventListener('visibilitychange', () => {
    loop.stoodStill();
    game.pause.hide(document.hidden);
  });
  window.addEventListener('resize', () => {
    game.stage.fit();
    game.screens.draw();
    loop.draw();
  });
}

/**
 * Start the game on a page: on the map, or in a level when the address asks for one.
 * @param {Window} window
 * @returns {{snapshot: () => ReturnType<typeof snapshotOf>}} a window into the running game
 */
export function startGame(window) {
  const { document } = window;
  const asked = askedOf(window);
  const game = assemble(window, asked);
  const { session, stage, screens, forgetting, tables, commands } = game;
  const loop = makeLoop(game);
  game.loop = loop;
  const frame = (ms) => {
    loop.frame(ms);
    window.requestAnimationFrame(frame);
  };

  bindPage(window, game.controls, commands, () => screens.now === 'level' && !forgetting.isAsking() && !tables.isBusy());
  listen(window, game, loop);
  stage.fit();
  if (asked.demo) commands.demo();
  if (asked.level === null && !asked.demo) screens.toMap();
  for (const id of OVERLAYS) document.getElementById(id).hidden = true;
  window.requestAnimationFrame(frame);
  return { snapshot: () => snapshotOf(session, stage.view, screens, game) };
}
