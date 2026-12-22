// The page: find the elements, hand them to the app, run it on every frame.

import { levels } from '../core/levels/index.js';
import { createSession } from '../core/session.js';
import { createApp } from './app.js';
import { bindKeys, bindPad, createControls } from './controls.js';
import { bindMap } from './map.js';
import { createSound } from './sound.js';
import { createSettingsStore, createStore } from './store.js';
import { createTilting } from './tilting.js';

const MOST_PIXEL_RATIO = 2;
const MAP_PIXEL_RATIO = 2; // the map canvas is drawn at twice its CSS size

const byId = (id) => document.getElementById(id);
const canvas = byId('scene');
const map = byId('map');

/** The canvas in CSS pixels, with its bitmap kept as sharp as the screen. */
function size() {
  const ratio = Math.min(MOST_PIXEL_RATIO, window.devicePixelRatio || 1);
  const { clientWidth: width, clientHeight: height } = canvas;
  if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
  if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
  return { width, height, ratio };
}

const mapCtx = map.getContext('2d');
mapCtx.setTransform(MAP_PIXEL_RATIO, 0, 0, MAP_PIXEL_RATIO, 0, 0);

const controls = createControls();
const store = createStore(window.localStorage);
const sound = createSound(window.AudioContext ?? window.webkitAudioContext);
const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const PARTS = {
  root: 'game',
  levels: 'levels',
  time: 'time',
  par: 'par',
  tilt: 'tilt',
  level: 'level',
  blobs: 'blobs',
  berries: 'berries',
  arrived: 'arrived',
  finishTime: 'finish-time',
  finishPar: 'finish-par',
  finishBerries: 'finish-berries',
  finishArrived: 'finish-arrived',
  finishBumps: 'finish-bumps',
  starFinish: 'star-finish',
  starBerries: 'star-berries',
  starPar: 'star-par',
  padLeft: 'pad-left',
  padRight: 'pad-right',
  padSplit: 'pad-split',
  padGather: 'pad-gather',
  demoButton: 'demo',
  bonesButton: 'bones',
  pauseButton: 'pause',
  soundButton: 'sound',
  leanButton: 'lean',
  calmButton: 'calm',
};
const app = createApp({
  session: createSession(levels, store.load()),
  controls,
  store,
  options: createSettingsStore(window.localStorage),
  sound,
  tilting: createTilting(window),
  asksCalm: () => lessMotion.matches,
  surface: {
    ctx: canvas.getContext('2d'),
    map: mapCtx,
    mapSize: { width: map.width / MAP_PIXEL_RATIO, height: map.height / MAP_PIXEL_RATIO },
    size,
  },
  parts: Object.fromEntries(Object.entries(PARTS).map(([name, id]) => [name, byId(id)])),
});
const { actions } = app;

const BUTTONS = {
  'to-map': actions.map,
  'finish-map': actions.map,
  restart: actions.restart,
  again: actions.restart,
  next: actions.goOn,
  demo: actions.demo,
  bones: actions.bones,
  pause: actions.pause,
  'go-on': actions.pause,
  sound: actions.quiet,
  lean: actions.lean,
  calm: actions.calm,
  forget: () => actions.ask(true),
  'forget-no': () => actions.ask(false),
  'forget-yes': actions.forget,
};

bindKeys(window, controls, actions);
bindMap(byId('levels'), actions.open);
for (const side of ['left', 'right', 'split', 'gather']) bindPad(byId(`pad-${side}`), side, controls);
for (const [id, action] of Object.entries(BUTTONS)) byId(id).addEventListener('click', action);
document.addEventListener('visibilitychange', () => document.hidden && actions.hide());
// No sound before the player has touched the page: the first touch or key wakes it.
for (const first of ['pointerdown', 'keydown']) window.addEventListener(first, sound.wake);

// ?level=3 opens that level if it is open; ?demo plays the level's walkthrough.
const asked = new URLSearchParams(window.location.search);
if (asked.has('level')) actions.open(Number(asked.get('level')) - 1);
if (asked.has('demo')) actions.demo();

function loop(nowMs) {
  app.frame(nowMs);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
