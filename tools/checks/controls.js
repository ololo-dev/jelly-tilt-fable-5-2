// Real keys and real touches on the real page, and the page's clock: the world
// runs at the same speed however fast the pictures come.

import assert from 'node:assert/strict';
import { hold, openGame, snapshot, until } from '../browser.js';
import { boxesOf, isOnScreen } from './layout.js';
import { LEVEL_1, PHONE } from './screens.js';

export async function checkKeys() {
  const game = await openGame(LEVEL_1);
  const { page } = game;
  await hold(game, 'right');
  await until(page, 's.tilt > 0.52 && s.vx > 1');
  await hold(game, 'none');
  await until(page, 's.tilt === 0');
  await hold(game, 'both');
  await until(page, 's.charge === 1');
  assert.equal(await page.getAttribute('#charge', 'aria-valuenow'), '100');
  await hold(game, 'none');
  await until(page, 's.bumps === 1 && !s.grounded && s.vy > 3');
  await page.keyboard.press('KeyR');
  await until(page, 's.steps < 60 && s.bumps === 0');
  await page.keyboard.press('KeyP');
  await until(page, 's.mode === "demo" && s.x > 5');
  await page.keyboard.press('ArrowLeft');
  await until(page, 's.mode === "play"');
  assert.deepEqual(game.errors, []);
  await game.close();
  console.log('ok  keys: tilt, level back, bump, restart with R, demo with P, world taken back with one key');
}

export async function checkTouch() {
  const game = await openGame(PHONE);
  const { page } = game;
  await hold(game, 'left');
  await until(page, 's.tilt < -0.52 && s.vx < -0.5');
  assert.equal(await page.getAttribute('#pad-left', 'data-held'), '');
  await hold(game, 'both');
  await until(page, 's.charge === 1');
  await hold(game, 'none');
  await until(page, 's.bumps === 1 && !s.grounded');
  await page.tap('#restart');
  await until(page, 's.steps < 60 && s.bumps === 0');
  await page.tap('#demo');
  await until(page, 's.mode === "demo" && s.finished', 40_000);
  const card = (await boxesOf(page, ['#finish']))[0];
  const size = page.viewportSize();
  assert.ok(card.width > 0 && isOnScreen(card, size), 'the finish card is on the screen');
  assert.match(await page.textContent('#finish-time'), /^\d+\.\d\d$/);
  await page.tap('#again');
  await until(page, 's.steps < 60 && !s.finished');
  await game.close();
  console.log('ok  touch: tilt, bump, restart and demo by touch alone; the demo reaches the flag and shows the time');
}

// Draws only every `skip`-th picture and reports where the blob is after `seconds` of holding right.
async function distanceWhenDrawing(skip, seconds) {
  const game = await openGame(LEVEL_1);
  const { page } = game;
  await page.evaluate((every) => {
    const real = window.requestAnimationFrame.bind(window);
    let count = 0;
    const slow = (fn) => real((ms) => (++count % every === 0 ? fn(ms) : slow(fn)));
    window.requestAnimationFrame = slow;
  }, skip);
  await page.waitForTimeout(300);
  await hold(game, 'right');
  // The first key also wakes the audio, which holds the page up once: the rate is measured after that.
  await page.waitForTimeout(700);
  const from = await page.evaluate(() => ({ now: performance.now(), steps: window.dollop.snapshot().steps }));
  await page.waitForTimeout(seconds * 1000);
  const to = await page.evaluate(() => ({ now: performance.now(), steps: window.dollop.snapshot().steps }));
  await game.close();
  return (to.steps - from.steps) / ((to.now - from.now) / 1000);
}

export async function checkClock() {
  const fast = await distanceWhenDrawing(1, 2);
  const slow = await distanceWhenDrawing(6, 2);
  assert.ok(Math.abs(fast - 240) < 12, `drawing every picture: ${fast.toFixed(1)} steps a second`);
  assert.ok(Math.abs(slow - 240) < 12, `drawing every sixth picture: ${slow.toFixed(1)} steps a second`);
  console.log(`ok  clock: ${fast.toFixed(0)} steps a second at full frame rate, ${slow.toFixed(0)} when drawing a sixth of the pictures`);
}

export async function checkSoftOutline() {
  const game = await openGame({ query: '?demo' });
  await until(game.page, 's.x > 20');
  const state = await game.page.evaluate(() => window.dollop.snapshot());
  assert.ok(state.outline.length >= 12, 'the outline is a ring of at least twelve points');
  await until(game.page, 's.finished', 40_000);
  const end = await snapshot(game.page);
  assert.deepEqual([end.bumps, end.eaten, end.arrived], [1, 5, 6]);
  assert.equal(await game.page.textContent('#finish-berries'), '5/5');
  await until(game.page, 's.level === 2 && s.mode === "demo"', 10_000);
  await game.close();
  console.log(`ok  demo: level 1 is played to the flag in ${end.time.toFixed(2)} s, then level 2 opens by itself; the outline has ${state.outline.length} points`);
}

// Level 2 by touch alone: tilt, a tap on split, a hold on gather beside the tilting thumb.
export async function checkSplitAndGather() {
  const game = await openGame({ ...PHONE, query: '?level=2' });
  const { page } = game;
  await hold(game, 'right');
  await until(page, 's.size === 3 && s.x > 14.5 && Math.abs(s.vx) < 0.2');
  await page.tap('#pad-split');
  await until(page, 's.blobs.length === 3');
  assert.equal(await page.textContent('#left'), '3');
  await until(page, 's.blobs.every((blob) => blob.x > 21)', 20_000);
  const seen = await snapshot(page);
  assert.equal(seen.pointed, 0, 'every single is in view after the split');
  await until(page, 's.eaten === 5 && s.blobs.every((blob) => blob.x > 31 && Math.abs(blob.vx) < 0.3)', 20_000);
  assert.equal((await snapshot(page)).blobs.length, 3, 'touching, but not gathered until asked');
  await page.dispatchEvent('#pad-gather', 'pointerdown', { pointerId: 7, pointerType: 'touch' });
  await until(page, 's.blobs.length === 1 && s.size === 6');
  assert.ok((await snapshot(page)).tilt > 0.5, 'gather was held while the other thumb tilted');
  await page.dispatchEvent('#pad-gather', 'pointerup', { pointerId: 7, pointerType: 'touch' });
  await game.close();
  console.log('ok  touch on level 2: a blob of 3 stops at the squeeze, a tap splits, singles pass, a hold gathers 6');
}
