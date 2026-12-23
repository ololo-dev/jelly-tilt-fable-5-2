// The way through the world on the real page: the map, a level finished, its
// stars kept, the next level open.

import assert from 'node:assert/strict';
import { hold, openGame, snapshot, until } from '../browser.js';
import { PHONE } from './screens.js';

// The whole round on a phone, by touch: map, level, stars, map, kept, forgotten.
export async function checkWorld() {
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
