// The leaderboard on the real page, against the real server: a run is sent,
// played by the server and seated in the tables.

import assert from 'node:assert/strict';
import { hold, openGame, until } from '../browser.js';
import { allBoxes, isOnScreen } from './layout.js';
import { PHONE } from './screens.js';

// The leaderboard on a phone, with a second device looking at the same server.
export async function checkBoard() {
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
