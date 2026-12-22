// Drives the real game in headless Chromium for pictures, recordings and checks.
// A film is a list of steps, each "verb:argument":
//   hold:right | hold:left | hold:both | hold:none   hold the world's sides (keys, or the
//                                                     corner controls on a touch screen)
//   key:KeyP          press a key once
//   down:KeyG  up:KeyG   hold a key, let it go
//   touch:#pad-gather  lift:#pad-gather   put a finger on a control, take it off
//   tap:#demo         tap or click an element
//   wait:1.5          let the game run for that many seconds
//   until:s.x > 9     wait until the game's snapshot `s` makes the expression true
//   shot:name.png     save a picture of the page
//   fill:#name-input=Plum   type into a field
//   run:script        run a script in the page;  reload:  open the page again

import { mkdir, rename, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { serve } from './serve.js';

const SIDES = { left: ['left'], right: ['right'], both: ['left', 'right'], none: [] };
const KEY_OF = { left: 'ArrowLeft', right: 'ArrowRight' };

const DESKTOP = { width: 1280, height: 720, touch: false, query: '', videoDir: null };

/** Serve the game and open it in a page. @returns the page, its url and a close() for everything. */
export async function openGame(options = {}) {
  const { width, height, touch, query, videoDir } = { ...DESKTOP, ...options };
  const server = await serve(0);
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const size = { width, height };
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: touch ? 2 : 1,
    hasTouch: touch,
    isMobile: touch,
    ...(videoDir ? { recordVideo: { dir: videoDir, size } } : {}),
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url + query);
  const close = async () => {
    await context.close();
    await browser.close();
    server.close();
  };
  return { page, url, errors, touch, close, browser };
}

/** Wait until an expression over the game's snapshot `s` is true. */
export function until(page, expression, timeout = 60_000) {
  return page.waitForFunction(`((s) => ${expression})(window.dollop.snapshot())`, null, { polling: 'raf', timeout });
}

/** The game's snapshot, without the long outline. */
export async function snapshot(page) {
  const state = await page.evaluate(() => window.dollop.snapshot());
  return { ...state, outline: undefined };
}

async function setSide(game, side, down) {
  if (!game.touch) return down ? game.page.keyboard.down(KEY_OF[side]) : game.page.keyboard.up(KEY_OF[side]);
  const pointerId = side === 'left' ? 1 : 2;
  return game.page.dispatchEvent(`#pad-${side}`, down ? 'pointerdown' : 'pointerup', { pointerId, pointerType: 'touch' });
}

/** Hold 'left' | 'right' | 'both' | 'none': by keys, or by the corner controls on a touch page. */
export async function hold(game, what) {
  for (const side of ['left', 'right']) await setSide(game, side, SIDES[what].includes(side));
}

/** The finger that the touch and lift steps use on the split and gather controls. */
const FINGER = { pointerId: 3, pointerType: 'touch' };

const VERBS = {
  hold: (game, what) => hold(game, what),
  key: (game, code) => game.page.keyboard.press(code),
  down: (game, code) => game.page.keyboard.down(code),
  up: (game, code) => game.page.keyboard.up(code),
  touch: (game, selector) => game.page.dispatchEvent(selector, 'pointerdown', FINGER),
  lift: (game, selector) => game.page.dispatchEvent(selector, 'pointerup', FINGER),
  tap: (game, selector) => (game.touch ? game.page.tap(selector) : game.page.click(selector)),
  wait: (game, seconds) => game.page.waitForTimeout(Number(seconds) * 1000),
  until: (game, expression) => until(game.page, expression),
  shot: (game, name, out) => game.page.screenshot({ path: join(out, name) }),
  fill: (game, what) => game.page.fill(what.slice(0, what.indexOf('=')), what.slice(what.indexOf('=') + 1)),
  // What the page keeps (progress, a name) is put there by a script, then the page is opened again.
  run: (game, script) => game.page.evaluate(script),
  reload: async (game) => {
    await game.page.reload();
    await game.page.waitForFunction('window.dollop');
  },
};

/**
 * Play a list of steps on the real game and save what it asks for into `out`.
 * @param {{out: string, steps: string[], video?: string, width?: number, height?: number,
 *   touch?: boolean, query?: string}} film  `video` names a .webm to record the whole film into
 */
export async function film({ out, steps, video = null, ...options }) {
  const dir = resolve(out);
  await mkdir(dir, { recursive: true });
  if (video) await rm(join(dir, video), { force: true });
  const game = await openGame({ ...options, videoDir: video ? dir : null });
  for (const step of steps) {
    const colon = step.indexOf(':');
    await VERBS[step.slice(0, colon)](game, step.slice(colon + 1), dir);
  }
  const state = await snapshot(game.page);
  await game.close();
  if (video) await rename(await game.page.video().path(), join(dir, video));
  if (game.errors.length) throw new Error(`The page reported errors: ${game.errors.join('; ')}`);
  return state;
}
