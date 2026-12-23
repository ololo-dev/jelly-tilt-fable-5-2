// The switches for music and sounds on the real page: reached by touch on a
// narrow screen, heard at once, kept over a reload.

import assert from 'node:assert/strict';
import { hold, openGame, snapshot, until } from '../browser.js';
import { TALL_PHONE } from './screens.js';
import { listen } from './sound.js';

// The centre of an element, and what the page would hit there.
function reachOf(page, selector) {
  return page.evaluate((query) => {
    const element = document.querySelector(query);
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return { selector: query, width: box.width, height: box.height, left: box.left, top: box.top, right: box.right, bottom: box.bottom, reached: element === hit || element.contains(hit) };
  }, selector);
}

export async function checkReach(page, selectors, label) {
  const size = page.viewportSize();
  for (const selector of selectors) {
    const box = await reachOf(page, selector);
    assert.ok(box.reached, `${label}: ${selector} is not covered`);
    assert.ok(box.left >= 0 && box.top >= 0 && box.right <= size.width && box.bottom <= size.height, `${label}: ${selector} is on the screen`);
    assert.ok(Math.min(box.width, box.height) >= 44, `${label}: ${selector} is big enough for a finger (${box.width.toFixed(0)} x ${box.height.toFixed(0)})`);
  }
}

export async function checkSwitchesByTouch() {
  const game = await openGame({ ...TALL_PHONE, query: '' });
  const { page } = game;
  await page.waitForTimeout(800);
  assert.equal((await snapshot(page)).sound.state, 'waiting');
  await checkReach(page, ['#map-options'], 'the map at 375 px');
  await page.tap('#map-options');
  await checkReach(page, ['#music', '#sounds', '#motion', '#map-options'], 'the options on the map at 375 px');
  await until(page, 's.sound.running && s.sound.time > 0.3');
  assert.ok((await listen(page, 2)).loud.music > 0.02, 'the first touch woke the music');
  await page.tap('#music');
  assert.equal(await page.getAttribute('#music', 'aria-checked'), 'false');
  await page.waitForTimeout(1200);
  assert.ok((await listen(page, 2)).loud.music < 0.002, 'the music is switched off');
  assert.match(await page.textContent('#sound-note'), /Sounds are on, music is off/);
  await page.tap('#map-options');
  await page.reload();
  await page.waitForFunction('window.dollop');
  assert.equal(await page.getAttribute('#music', 'aria-checked'), 'false', 'the choice survives a reload');
  assert.equal(await page.getAttribute('#sounds', 'aria-checked'), 'true');
  await page.tap('.place[data-level="1"]');
  await until(page, 's.screen === "level"');
  await checkReach(page, ['#pause', '#options-open', '#to-map', '#demo', '#restart', '#pad-left', '#pad-right', '#pad-split', '#pad-gather'], 'a level at 375 px');
  await page.tap('#options-open');
  await checkReach(page, ['#music', '#sounds', '#motion', '#options-open', '#pause'], 'the options in a level at 375 px');
  // Sounds without music: a bump is heard on the meter of the sounds, the meter of the music stays still.
  await page.tap('#options-open');
  await hold(game, 'both');
  await until(page, 's.charge === 1');
  const [bump] = await Promise.all([listen(page, 1.5), hold(game, 'none')]);
  assert.ok(bump.heard.includes('bump') && bump.loud.sounds > 0.02 && bump.loud.music < 0.002, `the bump is heard, the music is not (${JSON.stringify(bump.loud)})`);
  await page.tap('#options-open');
  await page.tap('#sounds');
  await page.tap('#music');
  await page.tap('#options-open');
  await hold(game, 'both');
  await until(page, 's.charge === 1');
  const [quiet] = await Promise.all([listen(page, 1.5), hold(game, 'none')]);
  assert.ok(quiet.loud.sounds < 0.002 && quiet.loud.music > 0.02, `now the music is heard and the bump is not (${JSON.stringify(quiet.loud)})`);
  await page.reload();
  await page.waitForFunction('window.dollop');
  assert.deepEqual([await page.getAttribute('#music', 'aria-checked'), await page.getAttribute('#sounds', 'aria-checked')], ['true', 'false'], 'both choices survive a reload');
  assert.deepEqual(game.errors, []);
  await game.close();
  console.log('ok  by touch at 375 px: music and sounds are switched separately, each is silent when off, both choices are kept; every control is in reach');
}
