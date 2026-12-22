// Wires the rules, the drawing and the page together. startGame() takes the
// browser's window as an argument, so the whole game can also be started on a
// stand-in for it in the tests.

import { DT, STEP_HZ } from '../rules/constants.js';
import { LEVELS } from '../rules/levels.js';
import { centreOf, isGrounded, velocityOf } from '../rules/softbody.js';
import { leftOf, timeOf } from '../rules/world.js';
import { answerEvents, drawView, makeView, resizeView, resetView, updateView } from '../view/renderer.js';
import { makeClock } from './clock.js';
import { makeHud } from './hud.js';
import { makeBoardClient } from './boardClient.js';
import { makeBoardScreen } from './boardScreen.js';
import { bindKeys, bindPad, makeControls } from './input.js';
import { makeMapScreen } from './mapScreen.js';
import { makeNameAsk } from './nameAsk.js';
import { makeSender } from './sender.js';
import { makeSession } from './session.js';
import { makeStore } from './store.js';

/** Sharper than this buys nothing on a phone and costs frames. */
const MAX_PIXEL_RATIO = 2;
/** The view's own motion never jumps further than this in one frame, seconds. */
const MAX_FRAME = 0.1;
/** The name is asked for this long after the first level finished by hand: the stars come first, seconds. */
const ASK_AFTER = 1.8;
/** In demo mode the next level opens by itself this long after the last one is finished, seconds. */
const DEMO_PAUSE = 3.2;

/** The page's elements the HUD writes to, by role. */
const HUD_ELEMENTS = {
  time: 'time',
  levelNumber: 'level-number',
  levelName: 'level-name',
  berries: 'berries',
  left: 'left',
  home: 'home',
  map: 'minimap',
  mapGround: 'minimap-ground',
  mapFlag: 'minimap-flag',
  mapBlobs: 'minimap-blobs',
  charge: 'charge',
  padLeft: 'pad-left',
  padRight: 'pad-right',
  padSplit: 'pad-split',
  padGather: 'pad-gather',
  demo: 'demo',
  finish: 'finish',
  finishTitle: 'finish-title',
  finishTime: 'finish-time',
  finishBerries: 'finish-berries',
  finishHome: 'finish-home',
  finishBumps: 'finish-bumps',
  finishStars: 'finish-stars',
  star0: 'star-0',
  star1: 'star-1',
  star2: 'star-2',
  finishPar: 'finish-par',
  finishNote: 'finish-note',
  next: 'next',
};

function hudElements(document) {
  const el = { root: document.body };
  for (const [role, id] of Object.entries(HUD_ELEMENTS)) el[role] = document.getElementById(id);
  return el;
}

function describe(blob) {
  const c = centreOf(blob);
  const v = velocityOf(blob);
  return { id: blob.id, size: blob.size, x: c.x, y: c.y, vx: v.x, vy: v.y, grounded: isGrounded(blob) };
}

/** What the running game looks like from outside: for the browser checks and the captures. */
function snapshotOf(session, view, screens) {
  const { world, mode } = session;
  const blobs = world.blobs.map(describe);
  const lead = world.blobs[0];
  return {
    mode,
    screen: screens.now,
    here: screens.here + 1,
    opened: session.opened,
    stars: session.result?.stars ?? null,
    counted: session.result?.counted ?? null,
    progress: session.progress,
    level: session.level.id,
    steps: world.steps,
    time: timeOf(world),
    tilt: world.tilt,
    charge: world.charge,
    bumps: world.bumps,
    finished: world.finished,
    eaten: world.eaten,
    arrived: world.arrived,
    left: leftOf(world),
    pointed: view.pointed,
    blobs,
    // The first blob, for checks that follow one.
    ...(blobs[0] ?? { x: null, y: null, vx: 0, vy: 0, grounded: false, size: 0 }),
    outline: lead ? Array.from({ length: lead.n }, (_, i) => [lead.x[i], lead.y[i]]) : [],
  };
}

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

// Size the canvas to its place on the page, sharp but not sharper than needed.
function fit(window, canvas, view) {
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  canvas.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
  resizeView(view, canvas.clientWidth, canvas.clientHeight);
}

// The picture of the level that is open: made anew when another level opens.
function makeStage(window, canvas, session) {
  const stage = {
    view: makeView(session.level),
    fit: () => fit(window, canvas, stage.view),
    renew() {
      stage.view = makeView(session.level);
      stage.fit();
    },
  };
  return stage;
}

/** What is on the page: the map of the world, or the level that is open. */
function makeScreens(document, session, stage, controls) {
  const root = document.getElementById('map');
  const el = { root, scenery: document.getElementById('map-scenery'), places: document.getElementById('map-places'), total: document.getElementById('map-total') };
  const map = makeMapScreen(el, LEVELS, (index) => {
    if (session.pick(index)) screens.toLevel();
  });
  const screens = {
    /** @type {'map' | 'level'} */
    now: 'level',
    /** The level the player stands at on the map, counted from 0. */
    here: session.index,
    draw() {
      if (screens.now === 'map') map.show(session.progress, screens.here, session.opened, root.clientWidth, root.clientHeight);
    },
    toMap() {
      controls.releaseAll();
      session.leaveRun();
      screens.here = session.whereNow();
      show('map');
      screens.draw();
    },
    /** Show the level the session has open. */
    toLevel() {
      stage.renew();
      show('level');
    },
  };

  function show(what) {
    screens.now = what;
    document.body.dataset.screen = what;
    root.hidden = what !== 'map';
  }
  return screens;
}

/** The elements of the tables and of the question for a name, by role. */
const BOARD_ELEMENTS = {
  root: 'board',
  tabLevel: 'board-tab-level',
  tabWorld: 'board-tab-world',
  prev: 'board-prev',
  next: 'board-next',
  title: 'board-title',
  rows: 'board-rows',
  own: 'board-own',
  note: 'board-note',
  name: 'board-name',
  rename: 'board-rename',
  close: 'board-close',
};
const NAME_ELEMENTS = { root: 'name-ask', form: 'name-form', input: 'name-input', error: 'name-error', later: 'name-later' };

const elementsBy = (document, ids) => Object.fromEntries(Object.entries(ids).map(([role, id]) => [role, document.getElementById(id)]));

/**
 * The leaderboard on the page: the tables, the name they call the player, and the
 * sending of finished runs to the server that serves the game.
 */
function makeTables(window, session, store, screens) {
  const { document } = window;
  // The page's own fetch, asked for at each call: a page without one has its tables out of reach.
  const client = makeBoardClient((...args) => window.fetch(...args));
  const nameAsk = makeNameAsk(elementsBy(document, NAME_ELEMENTS), store);
  const place = document.getElementById('finish-place');
  const sender = makeSender(client, store, nameAsk, (line) => { place.textContent = line; });
  const board = makeBoardScreen(elementsBy(document, BOARD_ELEMENTS), LEVELS, client, store, {
    watch(index, run) {
      session.watchRun(index, run.recording, run.name);
      board.close();
      screens.toLevel();
    },
    rename: () => nameAsk.ask(() => board.refresh()),
  });
  let seen = null;
  let askIn = null;
  // How long to wait before a run that has just ended is sent: not at all, unless the name must be asked for first.
  function waitFor(result) {
    if (!result?.counted) return null;
    return store.name() || store.wasAsked() ? 0 : ASK_AFTER;
  }
  return {
    board,
    isBusy: () => board.isOpen() || nameAsk.isAsking(),
    open: () => board.open(screens.now === 'map' ? screens.here : session.index),
    /**
     * Called after the steps of a picture: a run that has just ended by hand is sent. The
     * first time, when the name has still to be asked for, the stars are shown first.
     */
    follow(dt) {
      if (session.result !== seen) {
        seen = session.result;
        sender.clear();
        askIn = waitFor(seen);
      }
      if (askIn === null) return;
      askIn -= dt;
      if (askIn > 0) return;
      askIn = null;
      sender.finished(seen, session.recording);
    },
  };
}

/** What the keys and buttons of the page can ask for. */
function commandsFor(session, stage, screens, forgetting, tables) {
  return {
    board: () => tables.open(),
    restart() {
      session.restart();
      resetView(stage.view);
    },
    demo() {
      session.toggleDemo();
      if (session.mode === 'demo') resetView(stage.view);
    },
    next() {
      if (session.hasNext() && session.goTo(session.index + 1)) screens.toLevel();
    },
    map: () => screens.toMap(),
    forget: () => forgetting.ask(),
    keep: () => forgetting.close(),
    forgetAll: () => forgetting.forget(),
  };
}

// The one control that forgets everything, after asking.
function makeForgetting(document, session, store, screens) {
  const question = document.getElementById('confirm');
  const close = () => { question.hidden = true; };
  return {
    isAsking: () => !question.hidden,
    ask() {
      question.hidden = false;
      document.getElementById('confirm-no').focus();
    },
    close,
    forget() {
      store.clear();
      session.forget();
      close();
      screens.toMap();
    },
  };
}

/** Which command each button of the page gives, by the button's id. */
const BUTTONS = {
  restart: 'restart',
  again: 'restart',
  demo: 'demo',
  next: 'next',
  level: 'map',
  'to-map': 'map',
  'finish-map': 'map',
  'finish-board': 'board',
  'map-board': 'board',
  forget: 'forget',
  'confirm-no': 'keep',
  'confirm-yes': 'forgetAll',
};

// Keys, touch controls and buttons: everything the player can press.
function bindPage(window, controls, commands, isPlaying) {
  const { document } = window;
  bindKeys(window, controls, (command) => commands[command](), isPlaying);
  for (const what of ['left', 'right', 'split', 'gather']) bindPad(document.getElementById(`pad-${what}`), controls, what);
  for (const [id, command] of Object.entries(BUTTONS)) document.getElementById(id).addEventListener('click', commands[command]);
}

/**
 * Start the game on a page: on the map, or in a level when the address asks for one.
 * @param {Window} window
 * @returns {{snapshot: () => ReturnType<typeof snapshotOf>}} a window into the running game
 */
export function startGame(window) {
  const { document } = window;
  const canvas = document.getElementById('world');
  const ctx = canvas.getContext('2d');
  const store = makeStore(storageOf(window));
  const asked = askedOf(window);
  const session = makeSession(LEVELS, asked.level ?? 0, store.load());
  if (asked.level === null) session.goTo(session.opened - 1);
  const stage = makeStage(window, canvas, session);
  const controls = makeControls();
  // A page that draws slowly catches up by the clock: up to a second of steps per picture.
  const clock = makeClock(DT, STEP_HZ);
  const hud = makeHud(hudElements(document));
  const screens = makeScreens(document, session, stage, controls);
  const forgetting = makeForgetting(document, session, store, screens);
  const tables = makeTables(window, session, store, screens);
  const commands = commandsFor(session, stage, screens, forgetting, tables);
  let lastFrame = null;
  let sinceFinish = 0;

  // The demo goes on to the next level by itself, so every level can be watched hands off.
  function demoOnward(dt) {
    sinceFinish = session.world.finished ? sinceFinish + dt : 0;
    if (session.mode === 'demo' && sinceFinish > DEMO_PAUSE) commands.next();
  }

  // One picture of the level, after the steps the clock owes.
  function play(now, dt) {
    const steps = clock.stepsDue(now);
    const hands = controls.read();
    const before = session.progress;
    for (let i = 0; i < steps; i++) answerEvents(stage.view, session.world, session.step(hands));
    if (session.progress !== before) store.save(session.progress);
    tables.follow(dt);
    updateView(stage.view, session.world, dt);
    drawView(ctx, stage.view, session.world);
    hud.update(session, hands);
    demoOnward(dt);
  }

  function frame(ms) {
    const now = ms / 1000;
    const dt = Math.min(MAX_FRAME, now - (lastFrame ?? now));
    lastFrame = now;
    // While the map or the tables are up the level waits: it does not owe the steps it did not show.
    if (screens.now === 'level' && !tables.isBusy()) play(now, dt);
    else clock.pause();
    tables.board.tick(now);
    window.requestAnimationFrame(frame);
  }

  bindPage(window, controls, commands, () => screens.now === 'level' && !forgetting.isAsking() && !tables.isBusy());
  // A page that is hidden does not owe the steps it did not show either.
  document.addEventListener('visibilitychange', () => clock.pause());
  window.addEventListener('resize', () => {
    stage.fit();
    screens.draw();
  });

  stage.fit();
  if (asked.demo) commands.demo();
  if (asked.level === null && !asked.demo) screens.toMap();
  for (const id of ['confirm', 'board', 'name-ask']) document.getElementById(id).hidden = true;
  window.requestAnimationFrame(frame);
  return { snapshot: () => snapshotOf(session, stage.view, screens) };
}
