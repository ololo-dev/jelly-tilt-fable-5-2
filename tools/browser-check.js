#!/usr/bin/env node
// Checks the scenarios that need a real browser: layout without scrolling on
// narrow screens, real key and touch events, the page's clock, demo mode.
//   node tools/browser-check.js

import assert from 'node:assert/strict';
import { hold, openGame, snapshot, until } from './browser.js';

const LEVEL_1 = { query: '?level=1' };
const PHONE = { width: 375, height: 667, touch: true, ...LEVEL_1 };
const PHONE_ON_ITS_SIDE = { width: 667, height: 375, touch: true, ...LEVEL_1 };
const DESKTOP = { width: 1280, height: 720, ...LEVEL_1 };

/** Elements that must lie wholly on the screen, whatever its shape. */
const ALWAYS_IN_VIEW = [
  '#world', '#time', '#berries', '#left', '#home', '#minimap', '#demo', '#restart',
  '#pad-left', '#pad-right', '#pad-split', '#pad-gather',
];

async function boxesOf(page, selectors) {
  return page.evaluate((list) => list.map((selector) => {
    const box = document.querySelector(selector).getBoundingClientRect();
    return { selector, left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
  }), selectors);
}

function isOnScreen(box, size) {
  return box.left >= 0 && box.top >= 0 && box.right <= size.width && box.bottom <= size.height;
}

async function checkTouchSizes(page, size, label) {
  const [left, right, demo, restart] = await boxesOf(page, ['#pad-left', '#pad-right', '#demo', '#restart']);
  assert.ok(Math.min(left.width, right.width) >= 72, `${label}: the two tilt controls are thumb-sized`);
  assert.ok(left.right < size.width / 2 && right.left > size.width / 2, `${label}: one control in each bottom corner`);
  assert.ok(Math.min(left.bottom, right.bottom) > size.height - 40, `${label}: at the bottom, where the thumbs are`);
  assert.ok(Math.min(demo.width, restart.width) >= 44, `${label}: demo and restart are big enough to touch`);
}

async function checkFits(options, label) {
  const game = await openGame(options);
  const { page } = game;
  const size = page.viewportSize();
  const scroll = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    height: document.documentElement.scrollHeight,
  }));
  assert.ok(isOnScreen({ left: 0, top: 0, right: scroll.width, bottom: scroll.height }, size), `${label}: the page does not scroll`);
  for (const box of await boxesOf(page, ALWAYS_IN_VIEW)) {
    assert.ok(isOnScreen(box, size), `${label}: ${box.selector} is on the screen`);
  }
  if (options.touch) await checkTouchSizes(page, size, label);
  await game.close();
  console.log(`ok  ${label}: level and readouts fit without scrolling`);
}

async function checkKeys() {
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

async function checkTouch() {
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
  const from = await page.evaluate(() => ({ now: performance.now(), steps: window.dollop.snapshot().steps }));
  await page.waitForTimeout(seconds * 1000);
  const to = await page.evaluate(() => ({ now: performance.now(), steps: window.dollop.snapshot().steps }));
  await game.close();
  return (to.steps - from.steps) / ((to.now - from.now) / 1000);
}

async function checkClock() {
  const fast = await distanceWhenDrawing(1, 2);
  const slow = await distanceWhenDrawing(6, 2);
  assert.ok(Math.abs(fast - 240) < 12, `drawing every picture: ${fast.toFixed(1)} steps a second`);
  assert.ok(Math.abs(slow - 240) < 12, `drawing every sixth picture: ${slow.toFixed(1)} steps a second`);
  console.log(`ok  clock: ${fast.toFixed(0)} steps a second at full frame rate, ${slow.toFixed(0)} when drawing a sixth of the pictures`);
}

async function checkSoftOutline() {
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
async function checkSplitAndGather() {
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

const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

async function allBoxes(page, selector) {
  return page.evaluate((query) => [...document.querySelectorAll(query)].map((element) => {
    const box = element.getBoundingClientRect();
    return { selector: query, left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
  }), selector);
}

/** A world half travelled, as the page keeps it. */
const HALF_WAY = { levels: { 1: { stars: 3, time: 11.2 }, 2: { stars: 2, time: 24.31 }, 3: { stars: 3, time: 18.9 }, 4: { stars: 1, time: 71.02 }, 5: { stars: 0, time: null } } };

async function keep(page, progress) {
  await page.evaluate(`localStorage.setItem('dollop.progress', '${JSON.stringify(progress)}')`);
  await page.reload();
  await page.waitForFunction('window.dollop');
}

async function checkMapFits(options, label) {
  const game = await openGame(options);
  const { page } = game;
  const size = page.viewportSize();
  await keep(page, HALF_WAY);
  assert.equal((await snapshot(page)).screen, 'map', `${label}: the game opens on the map`);
  // The map comes in with a little motion: measure it once it stands still.
  await page.waitForTimeout(600);
  const places = await allBoxes(page, '.place');
  assert.equal(places.length, 12);
  for (const box of [...places, ...await boxesOf(page, ['#forget', '#map-total'])]) assert.ok(isOnScreen(box, size), `${label}: every level of the map is on the screen (${JSON.stringify(box)})`);
  const tokens = await allBoxes(page, '.place-token');
  assert.ok(Math.min(...tokens.map((box) => box.width)) >= 40, `${label}: a level is big enough to touch, not a dot`);
  const names = await allBoxes(page, '.place-name');
  names.forEach((a, i) => names.slice(i + 1).forEach((b) => assert.ok(!overlap(a, b), `${label}: no two names lie on each other`)));
  await game.close();
  console.log(`ok  ${label}: the map fits, twelve levels with their names, none smaller than ${Math.min(...tokens.map((box) => box.width)).toFixed(0)} px`);
}

async function checkCardFits(options, label) {
  const game = await openGame({ ...options, query: '?level=1&demo' });
  const { page } = game;
  await until(page, 's.finished', 30_000);
  await page.waitForTimeout(700);
  for (const box of await boxesOf(page, ['#finish', '#finish-map', '#again', '#next', '#finish-stars'])) {
    assert.ok(isOnScreen(box, page.viewportSize()), `${label}: ${box.selector} of the card is on the screen`);
  }
  await game.close();
  console.log(`ok  ${label}: the page after a level fits`);
}

// The whole round on a phone, by touch: map, level, stars, map, kept, forgotten.
async function checkWorld() {
  const game = await openGame({ ...PHONE, query: '' });
  const { page } = game;
  assert.equal(await page.isDisabled('.place[data-level="2"]'), true, 'a closed level cannot be started');
  await page.tap('.place[data-level="1"]');
  await until(page, 's.screen === "level" && s.level === 1');
  await hold(game, 'right');
  await until(page, 's.x > 29.2 && Math.abs(s.vx) < 0.2', 20_000);
  // Let it settle at the foot of the ledge: a bump thrown while it still rocks may fall short.
  await page.waitForTimeout(1200);
  await hold(game, 'both');
  await page.waitForTimeout(600);
  await hold(game, 'right');
  await until(page, 's.finished', 20_000);
  await hold(game, 'none');
  const end = await snapshot(page);
  assert.deepEqual([end.stars, end.counted, end.opened], [3, true, 2]);
  assert.equal(await page.getAttribute('#finish-stars', 'data-earned'), '3');
  await page.tap('#finish-map');
  await until(page, 's.screen === "map" && s.here === 2');
  assert.equal(await page.getAttribute('.place[data-level="1"]', 'data-state'), 'done');
  assert.equal(await page.getAttribute('.place[data-level="2"]', 'data-state'), 'open');
  await page.reload();
  await page.waitForFunction('window.dollop');
  const again = await snapshot(page);
  assert.deepEqual([again.screen, again.opened, again.progress.levels[1].stars], ['map', 2, 3], 'kept when the page is opened again');
  assert.equal(await page.textContent('.place[data-level="1"] .place-time'), end.time.toFixed(2));
  await page.tap('#forget');
  await page.tap('#confirm-no');
  assert.equal((await snapshot(page)).opened, 2, 'asked, and kept');
  await page.tap('#forget');
  await page.tap('#confirm-yes');
  assert.equal((await snapshot(page)).opened, 1);
  assert.equal(await page.evaluate("localStorage.getItem('dollop.progress')"), null);
  await game.close();
  console.log(`ok  the world by touch: level 1 from the map in ${end.time.toFixed(2)} s for 3 stars, level 2 opens, kept over a reload, forgotten after asking`);
}

// The leaderboard on a phone, with a second device looking at the same server.
async function checkBoard() {
  const game = await openGame({ ...PHONE, query: '' });
  const { page } = game;
  const other = await (await game.browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await other.goto(game.url);
  await other.click('#map-board');
  await other.waitForSelector('[data-watch="Granny Pip"]');
  await page.tap('.place[data-level="1"]');
  await hold(game, 'right');
  await until(page, 's.x > 29.2 && Math.abs(s.vx) < 0.2', 20_000);
  await page.waitForTimeout(1200);
  await hold(game, 'both');
  await page.waitForTimeout(600);
  await hold(game, 'right');
  await until(page, 's.finished', 20_000);
  await hold(game, 'none');
  await page.waitForSelector('#name-ask:not([hidden])');
  await page.tap('#name-ok');
  assert.equal(await page.isVisible('#name-ask'), true, 'an empty name is not taken');
  await page.tap('#name-input');
  await page.keyboard.type('<i>Plum</i>');
  await page.tap('#name-ok');
  await page.waitForFunction(() => document.getElementById('finish-place').textContent.includes('on this level'));
  await page.tap('#finish-board');
  await page.waitForSelector('.board-row[data-own]');
  assert.equal(await page.textContent('.board-row[data-own] .row-name'), '<i>Plum</i>', 'the name is shown letter for letter');
  assert.equal(await page.locator('.board-row i').count() > 0 && await page.locator('.row-name i').count(), 0, 'and is never markup');
  const size = page.viewportSize();
  for (const box of await allBoxes(page, '.board-card, .board-row, .row-watch')) assert.ok(isOnScreen(box, size), 'the table fits the narrow screen');
  const sideways = await page.evaluate(() => document.getElementById('board-rows').scrollWidth - document.getElementById('board-rows').clientWidth);
  assert.ok(sideways <= 0, 'the table does not scroll sideways');
  await other.waitForSelector('.row-watch[data-watch="<i>Plum</i>"]', { timeout: 10_000 });
  await page.tap('#board-tab-world');
  await page.waitForFunction(() => document.getElementById('board-title').textContent === 'The whole world' && document.querySelector('.board-row[data-own]'));
  await page.tap('#board-tab-level');
  await page.tap('.row-watch[data-watch="Granny Pip"]');
  await until(page, 's.screen === "level" && s.mode === "demo" && s.steps > 200 && s.x > 4');
  await until(page, 's.finished', 30_000);
  assert.equal(await page.textContent('#finish-title'), 'The run of Granny Pip');
  await game.close();
  console.log('ok  the tables by touch: a run sent and placed, a name typed and shown as text, seen on a second device without reloading, the house run watched');
}

await checkFits(PHONE, 'phone upright');
await checkFits(PHONE_ON_ITS_SIDE, 'phone on its side');
await checkFits(DESKTOP, 'desktop');
await checkKeys();
await checkTouch();
await checkClock();
await checkSoftOutline();
await checkSplitAndGather();
for (const [options, label] of [[PHONE, 'phone upright'], [PHONE_ON_ITS_SIDE, 'phone on its side'], [DESKTOP, 'desktop']]) {
  await checkMapFits({ ...options, query: '' }, label);
  await checkCardFits(options, label);
}
await checkWorld();
await checkBoard();
console.log('All browser checks passed.');
