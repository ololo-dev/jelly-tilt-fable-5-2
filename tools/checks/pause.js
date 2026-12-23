// The pause on the real page: by key, by button and by a hidden page. The world,
// the clock and the music wait, and go on from the same moment.

import assert from 'node:assert/strict';
import { openGame, snapshot, until } from '../browser.js';
import { TALL_PHONE } from './screens.js';
import { checkReach } from './switches.js';

// What must stand still while the game waits.
const frozen = (s) => ({ steps: s.steps, time: s.time, x: s.x, audio: s.sound.time, beats: s.sound.beats });

async function checkWaits(page, label) {
  const before = frozen(await snapshot(page));
  await page.waitForTimeout(1500);
  const after = await snapshot(page);
  assert.deepEqual(frozen(after), before, `${label}: the world, the level's clock and the music stand still`);
  assert.equal(after.sound.running, false, `${label}: the audio is stopped`);
  return before;
}

async function checkGoesOn(page, before, label) {
  await until(page, `s.steps > ${before.steps} && s.sound.time > ${before.audio}`);
  await page.waitForTimeout(1000);
  const after = await snapshot(page);
  assert.ok(after.steps - before.steps > 200 && after.steps - before.steps < 330, `${label}: it goes on from the same step, at its own pace (${after.steps - before.steps} steps in about a second)`);
  assert.ok(after.sound.time - before.audio > 0.8 && after.sound.time - before.audio < 1.4, `${label}: the music goes on from the same moment`);
}

const hidePage = (page, hidden) => page.evaluate((now) => {
  Object.defineProperty(document, 'hidden', { value: now, configurable: true });
  document.dispatchEvent(new window.Event('visibilitychange'));
}, hidden);

export async function checkPause() {
  const game = await openGame({ query: '?level=1&demo' });
  const { page } = game;
  await page.keyboard.press('KeyX');
  await until(page, 's.sound.running && s.time > 2');
  await page.keyboard.press('KeyK');
  assert.ok(await page.isVisible('#paused'), 'the page says that it is paused');
  const byKey = await checkWaits(page, 'paused by K');
  await page.keyboard.press('KeyK');
  assert.ok(!(await page.isVisible('#paused')));
  await checkGoesOn(page, byKey, 'after K');
  await hidePage(page, true);
  const hidden = await checkWaits(page, 'the page hidden');
  assert.equal((await snapshot(page)).paused, false);
  await hidePage(page, false);
  await checkGoesOn(page, hidden, 'the page seen again');
  await until(page, 's.finished', 30_000);
  assert.equal((await snapshot(page)).time, 11, 'the paused demo reaches the flag in the same time as ever');
  assert.deepEqual(game.errors, []);
  await game.close();

  const phone = await openGame({ ...TALL_PHONE, query: '?level=5&demo' });
  await phone.page.tap('#world', { position: { x: 180, y: 300 } });
  await until(phone.page, 's.sound.running && s.time > 1.5');
  await phone.page.tap('#pause');
  assert.equal(await phone.page.getAttribute('#pause', 'aria-pressed'), 'true');
  await checkReach(phone.page, ['#resume', '#pause', '#options-open'], 'paused at 375 px');
  const byButton = await checkWaits(phone.page, 'paused by the button');
  await phone.page.tap('#resume');
  await checkGoesOn(phone.page, byButton, 'after Go on');
  assert.deepEqual(phone.errors, []);
  await phone.close();
  console.log('ok  pause by K and by the button at 375 px, and a hidden page: world, clock and music stop and go on from the same moment');
}
