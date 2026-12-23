// Checks of the music and the sounds on the real page, with the browser's
// own audio. Nobody listens: what can be checked is what the page measures itself.
// The music and the sounds of the play each pass a meter of their own, and the
// conductor says which tune, which beat and which arrangement it is at.

import assert from 'node:assert/strict';
import { hold, openGame, snapshot, until } from '../browser.js';

// Runs in the page. Watches the sound for some seconds, or until the level has been finished for a
// while: every change of tune or arrangement with the beat it came at, the loudest moment of each
// meter, everything that was heard, and whether a beat was ever late.
function listenInPage([seconds, untilFinished]) {
  const seen = { changes: [], loud: { music: 0, sounds: 0 }, heard: new Set(), late: 0, beats: 0, frames: 0 };
  const from = window.performance.now();
  let last = null;
  let finishedAt = null;
  const over = (now, s) => {
    if (s.finished && finishedAt === null) finishedAt = now;
    return untilFinished ? finishedAt !== null && now - finishedAt > 2500 : now - from > seconds * 1000;
  };
  const note = (sound) => {
    const now = `${sound.tune} | ${sound.arrangement}`;
    if (last && now !== last.now) seen.changes.push({ from: last.now, to: now, beats: sound.beats, beatsBefore: last.beats });
    last = { now, beats: sound.beats };
    seen.loud.music = Math.max(seen.loud.music, sound.loud.music);
    seen.loud.sounds = Math.max(seen.loud.sounds, sound.loud.sounds);
    sound.heard.forEach((name) => seen.heard.add(name));
    if (sound.running && sound.nextBeatAt < sound.time) seen.late += 1;
    seen.beats = sound.beats;
    seen.frames += 1;
  };
  return new Promise((done) => {
    const tick = (now) => {
      const s = window.dollop.snapshot();
      if (s.sound.tune) note(s.sound);
      if (over(now, s)) return done({ ...seen, heard: [...seen.heard] });
      return window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
  });
}

export const listen = (page, seconds, untilFinished = false) => page.evaluate(listenInPage, [seconds, untilFinished]);

export async function checkSilenceThenSound() {
  const game = await openGame({ query: '' });
  const { page } = game;
  await page.waitForTimeout(1500);
  const before = (await snapshot(page)).sound;
  assert.equal(before.state, 'waiting');
  assert.equal(before.time, 0, 'no audio runs before the first touch or key');
  assert.equal(before.tune, undefined, 'and no tune has begun');
  assert.equal(await page.evaluate(() => document.body.dataset.sound), 'waiting');
  assert.match(await page.textContent('#sound-chip'), /Sound wakes at your first touch or key/);
  assert.ok(await page.isVisible('#sound-chip') && await page.isVisible('#map-options .sound-mark'), 'the page shows that there is sound');
  await page.keyboard.press('ArrowRight');
  await until(page, 's.sound.running && s.sound.time > 0.3');
  const onMap = await listen(page, 3);
  assert.equal((await snapshot(page)).sound.tune, 'Where To, Dollop?');
  assert.ok(onMap.loud.music > 0.02, `the tune of the map is heard (${onMap.loud.music.toFixed(3)})`);
  assert.equal(onMap.loud.sounds, 0, 'and nothing else');
  assert.equal(await page.evaluate(() => document.body.dataset.sound), 'on');
  // From the map into a level: the tune of the region takes over on a beat, and no beat is late.
  await page.keyboard.press('Enter');
  const [, into] = await Promise.all([until(page, 's.screen === "level"'), listen(page, 3)]);
  assert.equal((await snapshot(page)).sound.tune, 'Dew Rolling');
  const change = into.changes.find((one) => one.to.startsWith('Dew Rolling'));
  assert.ok(change && change.beats > change.beatsBefore, 'the new tune came with a beat');
  assert.equal(into.late, 0, 'the music never fell behind its clock');
  assert.ok(into.loud.music > 0.02);
  assert.deepEqual(game.errors, []);
  await game.close();
  console.log('ok  sound: nothing before the first key, the page says that sound waits; then the map\'s tune, and the region\'s tune from a beat on');
}

/** What the tune does in the demo of a level, and what must be heard there. */
const FOLLOWED = [
  { level: 1, arrangements: [/\+beat/, /\+counter/, /\+sparkle/, /pad\+lead/, /pad\+bass\+lead\+counter\+sparkle whole$/], heard: ['bump', 'land', 'eat', 'home', 'finish', 'star0', 'star1', 'star2'] },
  { level: 2, arrangements: [/singles/, /\+beat\+counter\+sparkle whole$/], heard: ['split', 'join', 'eat'] },
];

export async function checkMusicFollows() {
  for (const { level, arrangements, heard } of FOLLOWED) {
    const game = await openGame({ query: `?level=${level}&demo` });
    const { page } = game;
    // A key that holds nothing: the audio wakes, the demo plays on.
    await page.keyboard.press('KeyX');
    const seen = await listen(page, 0, true);
    assert.equal((await snapshot(page)).mode, 'demo');
    const names = seen.changes.map((change) => change.to);
    for (const wanted of arrangements) assert.ok(names.some((name) => wanted.test(name)), `level ${level}: the tune came to ${wanted} (${names.join(' / ')})`);
    for (const change of seen.changes) assert.ok(change.beats > change.beatsBefore, `level ${level}: "${change.to}" began with a beat`);
    for (const name of heard) assert.ok(seen.heard.includes(name), `level ${level}: ${name} was heard (${seen.heard.join(' ')})`);
    assert.equal(seen.late, 0, `level ${level}: no beat was late`);
    assert.ok(seen.loud.music > 0.03 && seen.loud.sounds > 0.03, `level ${level}: music ${seen.loud.music.toFixed(3)} and sounds ${seen.loud.sounds.toFixed(3)} are both heard`);
    assert.ok(seen.loud.sounds < 4 * seen.loud.music && seen.loud.music < 0.5, `level ${level}: the sounds do not drown the music, and nothing is near clipping`);
    assert.deepEqual(game.errors, []);
    await game.close();
  }
  console.log('ok  the music follows the play, always from a beat: growing, the last berry, the air, split and gather, the flag; every sound of the play is heard');
}

export async function checkRollingAndLost() {
  const game = await openGame({ query: '?level=1' });
  const { page } = game;
  await page.keyboard.press('KeyX');
  await until(page, 's.sound.running && s.sound.time > 0.3');
  // Music off: what the meter of the sounds reads now is the play alone.
  await page.click('#options-open');
  await page.click('#music');
  await page.click('#options-open');
  await page.waitForTimeout(1500);
  const still = await listen(page, 1);
  assert.ok(still.loud.sounds < 0.002, 'a blob at rest makes no sound');
  await hold(game, 'right');
  await until(page, 's.vx > 2 && s.grounded');
  const slow = await listen(page, 0.3);
  await until(page, 's.vx > 5 && s.grounded');
  const fast = await listen(page, 0.3);
  await hold(game, 'none');
  assert.ok(slow.loud.sounds > 0.004, `a rolling blob is heard (${slow.loud.sounds.toFixed(3)})`);
  assert.ok(fast.loud.sounds > slow.loud.sounds, `and louder the faster it rolls (${slow.loud.sounds.toFixed(3)} then ${fast.loud.sounds.toFixed(3)})`);
  assert.ok(fast.loud.music < 0.002, 'with the music switched off there is none');
  assert.deepEqual(game.errors, []);
  await game.close();

  // Level 2: the demo up to the pit, then the world is taken over and the bump over the pit left out.
  const pit = await openGame({ query: '?level=2&demo' });
  await pit.page.keyboard.press('KeyX');
  await until(pit.page, 's.blobs.length === 1 && s.x > 38', 40_000);
  await hold(pit, 'right');
  const lost = await listen(pit.page, 9);
  await hold(pit, 'none');
  assert.ok(lost.heard.includes('lost'), `a lost blob is heard (${lost.heard.join(' ')})`);
  assert.ok(lost.changes.some((change) => /muffled/.test(change.to)) && lost.changes.some((change) => /muffled/.test(change.from)), 'the music is muffled for a while, then clears');
  for (const change of lost.changes) assert.ok(change.beats > change.beatsBefore, 'and both begin with a beat');
  assert.deepEqual(pit.errors, []);
  await pit.close();
  console.log('ok  the rolling follows the speed of the blob; a lost blob is heard and muffles the tune for a while, from a beat to a beat');
}
