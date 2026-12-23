// Does everything fit? The level, the map and the card on screens of every shape:
// nothing off the screen, nothing on top of another thing, touch targets big enough.

import assert from 'node:assert/strict';
import { openGame, snapshot, until } from '../browser.js';

/** Elements that must lie wholly on the screen, whatever its shape. */
const ALWAYS_IN_VIEW = [
  '#world', '#time', '#berries', '#left', '#home', '#minimap', '#pause', '#to-map', '#demo', '#options-open', '#restart',
  '#pad-left', '#pad-right', '#pad-split', '#pad-gather',
];

export async function boxesOf(page, selectors) {
  return page.evaluate((list) => list.map((selector) => {
    const box = document.querySelector(selector).getBoundingClientRect();
    return { selector, left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
  }), selectors);
}

export function isOnScreen(box, size) {
  return box.left >= 0 && box.top >= 0 && box.right <= size.width && box.bottom <= size.height;
}

async function checkTouchSizes(page, size, label) {
  const [left, right, demo, restart] = await boxesOf(page, ['#pad-left', '#pad-right', '#demo', '#restart']);
  assert.ok(Math.min(left.width, right.width) >= 72, `${label}: the two tilt controls are thumb-sized`);
  assert.ok(left.right < size.width / 2 && right.left > size.width / 2, `${label}: one control in each bottom corner`);
  assert.ok(Math.min(left.bottom, right.bottom) > size.height - 40, `${label}: at the bottom, where the thumbs are`);
  assert.ok(Math.min(demo.width, restart.width) >= 44, `${label}: demo and restart are big enough to touch`);
}

export async function checkFits(options, label) {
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

const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export async function allBoxes(page, selector) {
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

export async function checkMapFits(options, label) {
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

export async function checkCardFits(options, label) {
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
