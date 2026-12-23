import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boot, pick } from './helpers/boot.js';
import { giveAudio } from './helpers/fakeAudio.js';

test('held keys tilt the world on the page, and the blob rolls', () => {
  const { window, game, play, el } = boot();
  window.fire('keydown', { code: 'ArrowRight' });
  play(1.5);
  const state = game.snapshot();
  assert.ok(Math.abs(state.tilt - Math.PI / 6) < 1e-9);
  assert.ok(state.x > 3.5 && state.vx > 1);
  assert.equal(el('time').textContent, '1.50');
  window.fire('keyup', { code: 'ArrowRight' });
  play(0.6);
  assert.equal(game.snapshot().tilt, 0);
});

test('the same distance is covered in a second, however slowly the page draws', () => {
  const xAfter = (fps) => {
    const { window, game, play } = boot();
    window.fire('keydown', { code: 'ArrowRight' });
    play(3, fps);
    return game.snapshot();
  };
  const fast = xAfter(60);
  const slow = xAfter(10);
  assert.equal(slow.steps, fast.steps);
  assert.equal(slow.x, fast.x);
});

test('the demo goes on to the second level by itself and plays it too: split, gather, home', () => {
  const { game, play, el } = boot('?demo');
  play(15, 30);
  assert.equal(game.snapshot().level, 2);
  assert.equal(game.snapshot().mode, 'demo');
  assert.equal(el('level-name').textContent, 'Bramble Burrow');
  let most = 0;
  for (let second = 0; second < 23; second++) {
    play(1, 30);
    most = Math.max(most, game.snapshot().blobs.length);
  }
  assert.equal(most, 3);
  const state = game.snapshot();
  assert.deepEqual([state.finished, state.eaten, state.arrived], [true, 5, 6]);
  assert.equal(el('next').hidden, false, 'and the third level is offered');
});

test('a resized page refits the canvas; a hidden page does not fast-forward', () => {
  const { window, game, play, el } = boot();
  el('world').clientWidth = 375;
  el('world').clientHeight = 667;
  window.fire('resize');
  assert.equal(el('world').width, 750);
  play(0.5);
  const steps = game.snapshot().steps;
  window.document.fire('visibilitychange');
  window.runFrame(500);
  assert.equal(game.snapshot().steps, steps);
});

/* ---------- pause ---------- */

test('a pause loses no time: the world and its clock stop at a step and go on from that very step', () => {
  const { window, game, play, el } = boot();
  window.fire('keydown', { code: 'ArrowRight' });
  play(2);
  const before = game.snapshot();
  window.fire('keydown', { code: 'KeyK' });
  assert.equal(game.snapshot().paused, true);
  play(30);
  const held = game.snapshot();
  assert.equal(held.steps, before.steps, 'not a step while it waits');
  assert.equal(held.time, before.time, 'the clock of the level stands');
  assert.deepEqual([held.x, held.y, held.tilt], [before.x, before.y, before.tilt]);
  assert.equal(el('time').textContent, '2.00');
  window.fire('keydown', { code: 'KeyK' });
  // The first picture after the pause starts the clock again; from it on a step for every 1/240 s.
  play(1 / 60);
  assert.equal(game.snapshot().steps, before.steps, 'the half minute that passed is not made up for');
  play(1);
  const after = game.snapshot();
  assert.equal(after.paused, false);
  assert.equal(after.steps, before.steps + 240, 'one second later it is one second further: nothing skipped, nothing made up');
  assert.equal(el('time').textContent, '3.00');
});

test('a paused run is the same run: it ends where the run without a pause ends', () => {
  const straight = boot();
  straight.window.fire('keydown', { code: 'ArrowRight' });
  straight.play(4);
  const paused = boot();
  paused.window.fire('keydown', { code: 'ArrowRight' });
  paused.play(1.5);
  paused.window.fire('keydown', { code: 'KeyK' });
  paused.play(3);
  paused.window.fire('keydown', { code: 'KeyK' });
  paused.play(2.5 + 1 / 60);
  const [a, b] = [straight.game.snapshot(), paused.game.snapshot()];
  assert.deepEqual([b.steps, b.x, b.y, b.vx, b.eaten], [a.steps, a.x, a.y, a.vx, a.eaten]);
});

test('what is tapped while the game is paused is not kept for later', () => {
  const { window, game, play, el } = boot('?level=1&demo');
  play(6);
  assert.ok(game.snapshot().size > 1, 'the demo has grown the blob');
  window.fire('keydown', { code: 'KeyK' });
  const before = game.snapshot();
  el('pad-split').fire('pointerdown', { pointerId: 1 });
  el('pad-split').fire('pointerup', { pointerId: 1 });
  play(1);
  window.fire('keydown', { code: 'KeyK' });
  play(0.1);
  const after = game.snapshot();
  assert.equal(after.mode, 'demo', 'the world was not taken over by a tap it never saw');
  assert.equal(after.blobs.length, before.blobs.length);
});

test('a hidden page waits like a pause, sound and all, and goes on from the same moment when it is seen again', () => {
  const contexts = [];
  const { window, game, play } = boot('?level=1', undefined, undefined, (page) => contexts.push(giveAudio(page)));
  const made = contexts[0];
  window.fire('keydown', { code: 'ArrowRight' });
  play(1);
  const before = game.snapshot();
  assert.equal(made.length, 1, 'the key woke the audio');
  window.document.hidden = true;
  window.document.fire('visibilitychange');
  assert.equal(made[0].state, 'suspended', 'the music stops with the page');
  assert.equal(game.snapshot().paused, false, 'nobody pressed pause');
  play(5);
  assert.equal(game.snapshot().steps, before.steps);
  window.document.hidden = false;
  window.document.fire('visibilitychange');
  assert.equal(made[0].state, 'running');
  play(1 / 60);
  assert.equal(game.snapshot().steps, before.steps, 'the time it was hidden is not made up for');
  play(1);
  assert.equal(game.snapshot().steps, before.steps + 240);
});

test('the pause stops the music too, and both go on together', () => {
  const contexts = [];
  const { window, game, play, el } = boot('?level=1', undefined, undefined, (page) => contexts.push(giveAudio(page)));
  const [made] = contexts;
  window.fire('keydown', { code: 'ArrowRight' });
  // The stand-in audio has no clock of its own: move it with the pictures.
  const run = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      made[0].pass(1 / 60);
      play(1 / 60);
    }
  };
  run(2);
  el('pause').fire('click');
  const before = game.snapshot();
  assert.equal(made[0].state, 'suspended');
  run(10);
  const held = game.snapshot();
  assert.deepEqual([held.steps, held.sound.time, held.sound.beats], [before.steps, before.sound.time, before.sound.beats]);
  assert.equal(held.sound.running, false);
  el('resume').fire('click');
  run(1);
  const after = game.snapshot();
  assert.equal(after.steps, before.steps + 240 - 4, 'the first picture starts the clock again');
  assert.ok(Math.abs(after.sound.time - before.sound.time - 1) < 1e-6);
  assert.ok(after.sound.beats > before.sound.beats);
});

test('on the map the tune of the map plays; in a level the tune of its region', () => {
  const contexts = [];
  const { window, game, play } = boot('', undefined, undefined, (page) => contexts.push(giveAudio(page)));
  const [made] = contexts;
  window.fire('pointerdown');
  const run = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) {
      made[0].pass(1 / 60);
      play(1 / 60);
    }
  };
  run(2);
  assert.equal(game.snapshot().sound.tune, 'Where To, Dollop?');
  const page = { el: (id) => window.document.getElementById(id) };
  pick(page, 1);
  run(2);
  assert.equal(game.snapshot().sound.tune, 'Dew Rolling');
  window.fire('keydown', { code: 'KeyM' });
  run(2);
  assert.equal(game.snapshot().sound.tune, 'Where To, Dollop?');
});

test('the moment the browser takes to make the audio at the first touch is not owed by the level', () => {
  const contexts = [];
  const { window, game } = boot('?level=1', undefined, undefined, (page) => contexts.push(giveAudio(page)));
  for (let frame = 1; frame <= 60; frame++) window.runFrame(frame / 60);
  assert.equal(game.snapshot().steps, 240);
  // The key wakes the audio; the page stands still for a quarter of a second while the browser makes it.
  window.fire('keydown', { code: 'ArrowRight' });
  assert.equal(contexts[0].length, 1);
  window.runFrame(1.25);
  assert.equal(game.snapshot().steps, 240, 'the level does not leap ahead to make up for it');
  window.runFrame(1.25 + 1 / 60);
  assert.equal(game.snapshot().steps, 244);
  // A later key makes no audio and costs nothing.
  window.fire('keydown', { code: 'ArrowLeft' });
  window.runFrame(1.25 + 2 / 60);
  assert.equal(game.snapshot().steps, 248);
});

test('a picture stamped before the page stood still does not start the clock: the stall is not owed either way', () => {
  const contexts = [];
  let pageClock = 0;
  const { window, game } = boot('?level=1', undefined, undefined, (page) => {
    contexts.push(giveAudio(page));
    page.performance = { now: () => pageClock };
  });
  for (let frame = 1; frame <= 60; frame++) window.runFrame(frame / 60);
  // The browser begins a picture at 1.02 s, hands the key to the page first, and the page stands still until 1.25 s.
  pageClock = 1250;
  window.fire('keydown', { code: 'ArrowRight' });
  window.runFrame(1.02);
  assert.equal(game.snapshot().steps, 240, 'the picture that began before the stall takes no step');
  window.runFrame(1.27);
  assert.equal(game.snapshot().steps, 240, 'the first picture after it starts the clock again');
  window.runFrame(1.27 + 1 / 60);
  assert.equal(game.snapshot().steps, 244);
});
