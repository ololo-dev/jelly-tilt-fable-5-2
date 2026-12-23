// Drives the real game in the installed Chrome, headless, for pictures, recordings and
// checks. A recording is a series of pictures of the page, each kept with the moment it
// was taken, and joined into a .webm by ffmpeg: Playwright's own recorder is not here.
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

import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { serve } from './serve.js';

/** The ffmpeg that joins the pictures of a recording, unless FFMPEG names another. */
const FFMPEG = process.env.FFMPEG ?? '/opt/homebrew/bin/ffmpeg';
/** Pictures a second in a finished recording. */
const FILM_RATE = 25;

const SIDES = { left: ['left'], right: ['right'], both: ['left', 'right'], none: [] };
const KEY_OF = { left: 'ArrowLeft', right: 'ArrowRight' };

const DESKTOP = { width: 1280, height: 720, touch: false, query: '' };

/** Serve the game and open it in a page. @returns the page, its url and a close() for everything. */
export async function openGame(options = {}) {
  const { width, height, touch, query } = { ...DESKTOP, ...options };
  const server = await serve(0);
  const url = `http://localhost:${server.address().port}/`;
  // The Chrome that is installed on this machine: no browser is downloaded for the tools.
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: touch ? 2 : 1,
    hasTouch: touch,
    isMobile: touch,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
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
 * Take pictures of the page, one after another, until stop() is called; stop() joins them
 * into a .webm in which every picture stays for as long as it did on the page.
 */
export async function startRecording(page, file) {
  const frames = await mkdtemp(join(tmpdir(), 'dollop-film-'));
  const taken = [];
  let rolling = true;
  const roll = (async () => {
    while (rolling) {
      const at = Date.now();
      const name = `${String(taken.length).padStart(5, '0')}.jpg`;
      const ok = await page.screenshot({ path: join(frames, name), type: 'jpeg', quality: 88, scale: 'css' }).then(() => true, () => false);
      if (ok) taken.push({ name, at });
    }
  })();
  return async function stop() {
    rolling = false;
    await roll;
    const end = Date.now();
    const lines = taken.flatMap((frame, i) => [`file '${frame.name}'`, `duration ${(((taken[i + 1]?.at ?? end) - frame.at) / 1000).toFixed(3)}`]);
    // The concat reader wants the last picture named twice to keep its duration.
    await writeFile(join(frames, 'frames.txt'), ['ffconcat version 1.0', ...lines, `file '${taken.at(-1).name}'`, ''].join('\n'));
    await promisify(execFile)(FFMPEG, [
      '-y', '-loglevel', 'error', '-f', 'concat', '-i', join(frames, 'frames.txt'),
      '-vf', `fps=${FILM_RATE},scale=trunc(iw/2)*2:trunc(ih/2)*2`, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-pix_fmt', 'yuv420p', '-an', file,
    ]);
    await rm(frames, { recursive: true, force: true });
    return taken.length;
  };
}

/**
 * Play a list of steps on the real game and save what it asks for into `out`.
 * @param {{out: string, steps: string[], video?: string, width?: number, height?: number,
 *   touch?: boolean, query?: string}} film  `video` names a .webm to record the whole film into
 */
export async function film({ out, steps, video = null, ...options }) {
  const dir = resolve(out);
  await mkdir(dir, { recursive: true });
  if (video) await rm(join(dir, video), { force: true });
  const game = await openGame(options);
  const stop = video ? await startRecording(game.page, join(dir, video)) : null;
  for (const step of steps) {
    const colon = step.indexOf(':');
    await VERBS[step.slice(0, colon)](game, step.slice(colon + 1), dir);
  }
  const state = await snapshot(game.page);
  await stop?.();
  await game.close();
  if (game.errors.length) throw new Error(`The page reported errors: ${game.errors.join('; ')}`);
  return state;
}
