// Checks of the living world on the real page: less motion stills plants and
// creatures, and nothing that only lives in a level or on the map lies over what the
// player has to see or touch. (plants.js and creatures.js check how they answer.)

import assert from 'node:assert/strict';
import { hold, openGame, snapshot, until } from '../browser.js';
import { TALL_PHONE } from './screens.js';

// The colour of the canvas at a point of the page, as [r, g, b].
function pixelAt(page, x, y) {
  return page.evaluate(([px, py]) => {
    const canvas = document.getElementById('world');
    const ratio = canvas.width / canvas.clientWidth;
    return [...canvas.getContext('2d').getImageData(Math.round(px * ratio), Math.round(py * ratio), 1, 1).data].slice(0, 3);
  }, [x, y]);
}

export async function checkLessMotion() {
  const game = await openGame({ ...TALL_PHONE, query: '?level=5' });
  const { page } = game;
  await page.waitForTimeout(400);
  await page.tap('#options-open');
  await page.tap('#motion');
  await page.tap('#options-open');
  assert.equal(await page.getAttribute('#motion', 'aria-checked'), 'true');
  const before = (await snapshot(page)).living.creatures;
  await hold(game, 'both');
  await until(page, 's.charge === 1');
  await hold(game, 'right');
  await until(page, 's.bumps === 1 && s.tilt > 0.52 && s.x > 4.5');
  const calm = await snapshot(page);
  assert.deepEqual([calm.living.calm, calm.living.lean], [true, 0], 'the level is upright though the world is tilted');
  assert.ok(calm.living.plants.length > 5 && calm.living.plants.every((plant) => plant.bend === 0 && plant.speed === 0), 'plants keep still, under the blob and after a bump');
  assert.deepEqual(calm.living.creatures, before, 'creatures keep still');
  // The dial: paper inside its rim, and the arrow in it leans the way gravity pulls.
  const paper = await pixelAt(page, 375 / 2 - 14, 118 - 14);
  assert.ok(paper[0] > 235 && paper[1] > 225 && paper[2] > 200, `a dial shows the pull of gravity (${paper})`);
  const tip = await pixelAt(page, 375 / 2 + 8, 118 + 14);
  assert.ok(tip[0] > 120 && tip[1] < 90, `its arrow points down and to the right (${tip})`);
  await hold(game, 'none');
  await page.reload();
  await page.waitForFunction('window.dollop');
  await page.waitForTimeout(300);
  assert.equal((await snapshot(page)).living.calm, true, 'less motion is kept over a reload');
  assert.equal(await page.getAttribute('#motion', 'aria-checked'), 'true');
  assert.equal(await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === 'running').length), 0, 'and nothing on the page moves by itself');
  assert.deepEqual(game.errors, []);
  await game.close();
  console.log('ok  less motion by touch: plants and creatures still, no shake, the level upright, an arrow for gravity, kept over a reload');
}

// What is on top at the middle of an element: the element itself, or something inside it.
function topmostIsOwn(page, selector) {
  return page.evaluate((query) => [...document.querySelectorAll(query)].every((element) => {
    const box = element.getBoundingClientRect();
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return box.width > 0 && (top === element || element.contains(top));
  }), selector);
}

export async function checkNothingHidden() {
  for (const level of [3, 7, 12]) {
    const game = await openGame({ ...TALL_PHONE, query: `?level=${level}` });
    const { page } = game;
    await hold(game, 'right');
    await page.waitForTimeout(900);
    for (const selector of ['#pad-left', '#pad-right', '#pad-split', '#pad-gather', '#restart', '#demo', '#to-map', '#options-open']) {
      assert.ok(await topmostIsOwn(page, selector), `level ${level}: nothing lies over ${selector}`);
    }
    const state = await snapshot(page);
    assert.equal(state.pointed, 0, `level ${level}: the blob is in view`);
    await hold(game, 'none');
    await game.close();
  }
  const game = await openGame({ ...TALL_PHONE, query: '' });
  await game.page.waitForTimeout(700);
  assert.ok(await topmostIsOwn(game.page, '.place'), 'on the map every level can be touched: the scenery is behind it');
  for (const selector of ['#map-board', '#map-options', '#forget']) assert.ok(await topmostIsOwn(game.page, selector), `nothing lies over ${selector}`);
  assert.equal(await game.page.locator('.map-sign').count(), 3, 'the three regions are named on the map');
  assert.ok(await game.page.locator('.map-creature').count() >= 3 && await game.page.locator('.map-plant').count() >= 9, 'and lived in');
  await game.close();
  console.log('ok  at 375 px nothing that only lives in a level or on the map lies over the touch controls, the levels or the blob');
}
