#!/usr/bin/env node
// Records the screencasts and the stills kept in docs/, one folder for each
// round: `node scripts/record.js` records them all, `node scripts/record.js
// split things` only those. The moment of a still is found by playing the
// level's walkthrough without a browser first; the page, in demo mode, then
// shows the same thing at the same time on its clock.

import { mkdir, rename, rm } from 'node:fs/promises';
import { chromium } from 'playwright';
import { serve } from '../bin/serve.js';
import { blobCentre } from '../src/core/blob.js';
import { levels } from '../src/core/levels/index.js';
import { createSession, openLevel, startDemo, stepSession } from '../src/core/session.js';
import { clockSeconds, NO_KEYS } from '../src/core/world.js';

const DOCS = new URL('../docs/', import.meta.url).pathname;
const WIDE = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const CLOSE_UP = { ...WIDE, deviceScaleFactor: 2 }; // for stills of a face
const STARS_SHOWN_MS = 2400; // the three stars of the finish card come one by one
const MAP_SHOWN_MS = 1500; // long enough to read the map in the screencast
const PAUSED_MS = 2500; // long enough to see that nothing moves
const ALL_OPEN = Object.fromEntries(levels.map((level) => [level.id, { stars: 0, best: null }]));

/** The time on the level's clock at which its demo first shows what `seen(world, centres)` asks for. */
function momentWhen(levelId, seen) {
  const session = createSession(levels, ALL_OPEN);
  openLevel(session, levelId - 1);
  startDemo(session);
  while (!seen(session.world, session.world.blobs.map(blobCentre))) {
    if (session.world.finished) throw new Error(`the demo of level ${levelId} never shows a still that was asked for`);
    stepSession(session, NO_KEYS);
  }
  return clockSeconds(session.world);
}

/** How many of the blobs are inside the box x0..x1, y0..y1. */
function inside(centres, x0, x1, y0 = -Infinity, y1 = Infinity) {
  return centres.filter((centre) => centre.x > x0 && centre.x < x1 && centre.y > y0 && centre.y < y1).length;
}

/** Moments of the walkthroughs worth a still: [level, what the world shows then]. */
const MOMENTS = {
  fullTilt: [1, (world, [jub]) => world.lean === 1 && jub.vx > 3],
  overLedge: [1, (world, [jub]) => !world.blobs[0].grounded && jub.x > 29.6],
  stoppedAtSqueeze: [2, (world, [jub]) => world.eaten === 6 && jub.x > 14.5 && jub.vx < 0.05],
  insideSqueeze: [2, (world, centres) => inside(centres, 16.5, 19.5) >= 3],
  onDrum: [3, (world, [jub]) => jub.x > 13.5 && jub.x < 17 && jub.y > 6.5],
  inWind: [4, (world, centres) => inside(centres, 19.8, 23, 6, 12) >= 2],
  onThorns: [5, (world) => world.lost >= 1],
  onRaft: [6, (world, [jub]) => jub.x > 21 && jub.y > 5.4 && world.things.some((thing) => thing.rim && thing.x > 19)],
  overSummitPit: [12, (world, centres) => inside(centres, 38, 43) >= 2],
  backOnTheLedge: [1, (world, [jub]) => world.bumps === 1 && world.blobs[0].grounded && jub.x > 30.3],
  topOfTheJump: [2, (world, [jub]) => world.bumps >= 1 && !world.blobs[0].grounded && jub.vy < 1],
};

/** A visit some way into the world: three levels finished, the fourth open, the rest closed. */
const SOME_WAY = { 1: { stars: 3, best: 19.4 }, 2: { stars: 2, best: 34.15 }, 3: { stars: 3, best: 22.9 } };

let origin;
let browser;

/** A page of the game: `screen` is WIDE or PHONE; a `video` name records the visit into `folder`. */
async function visit(folder, screen, query, { video, progress = ALL_OPEN } = {}) {
  const recording = video ? { recordVideo: { dir: folder, size: screen.viewport } } : {};
  const context = await browser.newContext({ ...screen, ...recording });
  await context.addInitScript((kept) => window.localStorage.setItem('jub-rolls-progress', kept), JSON.stringify(progress));
  const page = await context.newPage();
  await page.goto(`${origin}/${query}`);
  return {
    page,
    /** Wait until the demo shows one of the MOMENTS. */
    async when(moment) {
      const [levelId, seen] = MOMENTS[moment];
      await page.waitForFunction(
        ([id, seconds]) => document.getElementById('level').textContent.startsWith(`Level ${id},`) && Number(document.getElementById('time').textContent) >= seconds,
        [levelId, momentWhen(levelId, seen)],
        { timeout: 120_000 },
      );
    },
    /** Wait until the demo shows one of the MOMENTS, then keep a still of it. */
    async still(name, moment) {
      await this.when(moment);
      await page.screenshot({ path: `${folder}${name}.png` });
    },
    /** Wait for the flag and the stars of the finish card; with a name, keep a still of them. */
    async finish(name) {
      await page.waitForSelector('[data-mode="finished"]', { timeout: 120_000 });
      await page.waitForTimeout(STARS_SHOWN_MS);
      if (name) await page.screenshot({ path: `${folder}${name}.png` });
    },
    async close() {
      await context.close();
      if (video) await rename(await page.video().path(), `${folder}${video}.webm`);
    },
  };
}

const SHOOTS = {
  /** Round one: the first level, rolled and bumped to the flag. */
  async demo(folder) {
    const wide = await visit(folder, WIDE, '?level=1&demo', { video: 'walkthrough' });
    await wide.still('tilt', 'fullTilt');
    await wide.still('ledge', 'overLedge');
    await wide.finish('flag');
    await wide.close();
    const phone = await visit(folder, PHONE, '?level=1&demo');
    await phone.still('narrow', 'fullTilt');
    await phone.close();
  },

  /** Round two: berries, the squeeze, a split and a gather on the second level. */
  async split(folder) {
    const wide = await visit(folder, WIDE, '?level=2&demo', { video: 'split' });
    await wide.still('stopped', 'stoppedAtSqueeze');
    await wide.still('squeeze', 'insideSqueeze');
    await wide.finish('finished');
    await wide.close();
    const phone = await visit(folder, PHONE, '?level=2&demo');
    await phone.still('narrow', 'insideSqueeze');
    await phone.close();
  },

  /** Round three: the demo plays levels 3 to 6 in a row, one new thing in each. */
  async things(folder) {
    const wide = await visit(folder, WIDE, '?level=3&demo', { video: 'things' });
    await wide.still('drum', 'onDrum');
    await wide.still('wind', 'inWind');
    await wide.still('thorns', 'onThorns');
    await wide.still('raft', 'onRaft');
    await wide.finish();
    await wide.close();
    const phone = await visit(folder, PHONE, '?level=4&demo');
    await phone.still('narrow', 'inWind');
    await phone.close();
  },

  /** Round four: the map, a level started from it, its stars, and the next level open on the map. */
  async world(folder) {
    const wide = await visit(folder, WIDE, '', { video: 'world', progress: SOME_WAY });
    await wide.page.waitForTimeout(MAP_SHOWN_MS);
    await wide.page.screenshot({ path: `${folder}map.png` });
    await wide.page.click('[data-level="3"]');
    await wide.page.waitForTimeout(MAP_SHOWN_MS);
    await wide.page.keyboard.press('p'); // the demo plays the level
    await wide.finish('stars');
    await wide.page.click('#finish-map');
    await wide.page.waitForTimeout(2 * MAP_SHOWN_MS);
    await wide.close();
    const late = await visit(folder, WIDE, '?level=12&demo');
    await late.still('late', 'overSummitPit');
    await late.close();
    const phone = await visit(folder, PHONE, '', { progress: SOME_WAY });
    await phone.page.waitForTimeout(MAP_SHOWN_MS);
    await phone.page.screenshot({ path: `${folder}map-narrow.png` });
    await phone.close();
  },

  /** Round five: the faces of the blob through a level, a pause and a return, then the same level with less motion. */
  async life(folder) {
    const wide = await visit(folder, WIDE, '?level=2&demo', { video: 'life' });
    await wide.when('topOfTheJump');
    await wide.page.keyboard.press('Space');
    await wide.page.waitForTimeout(PAUSED_MS);
    await wide.page.screenshot({ path: `${folder}paused.png` });
    await wide.page.keyboard.press('Space');
    await wide.finish();
    for (const key of ['p', 'c', 'p']) await wide.page.keyboard.press(key); // take the world back, ask for less motion, play the demo again
    await wide.page.waitForSelector('[data-mode="demo"][data-calm="true"]');
    await wide.page.waitForFunction(() => Number(document.getElementById('time').textContent) < 1);
    await wide.still('less-motion', 'insideSqueeze');
    await wide.finish();
    await wide.close();
    const near = await visit(folder, CLOSE_UP, '?level=1&demo');
    await near.still('air', 'overLedge');
    await near.still('landed', 'backOnTheLedge');
    await near.close();
    const phone = await visit(folder, PHONE, '?level=2&demo');
    await phone.when('stoppedAtSqueeze');
    await phone.page.tap('#pause'); // the options show while the game is paused
    await phone.page.screenshot({ path: `${folder}controls-narrow.png` });
    await phone.close();
  },
};

const asked = process.argv.slice(2);
const names = asked.length > 0 ? asked : Object.keys(SHOOTS);
const server = await serve(0);
origin = `http://localhost:${server.address().port}`;
browser = await chromium.launch();
for (const name of names) {
  const folder = `${DOCS}${name}/`;
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  await SHOOTS[name](folder);
  console.log(`Recorded ${folder}`);
}
await browser.close();
server.close();
