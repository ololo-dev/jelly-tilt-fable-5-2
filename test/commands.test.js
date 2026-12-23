import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boot, pick, playLevelOneByHand, placesOf } from './helpers/boot.js';
import { fakeStorage } from './helpers/fakeBoard.js';

test('the touch controls tilt and bump, and the buttons restart and demo by touch', () => {
  const { game, play, el } = boot();
  el('pad-left').fire('pointerdown', { pointerId: 1 });
  el('pad-right').fire('pointerdown', { pointerId: 2 });
  play(0.5);
  assert.equal(game.snapshot().charge, 1);
  el('pad-left').fire('pointerup', { pointerId: 1 });
  el('pad-right').fire('pointerup', { pointerId: 2 });
  play(0.2);
  assert.equal(game.snapshot().bumps, 1);
  assert.equal(game.snapshot().grounded, false);
  el('restart').fire('click');
  play(0.1);
  assert.equal(game.snapshot().bumps, 0);
  el('demo').fire('click');
  play(1);
  assert.equal(game.snapshot().mode, 'demo');
  assert.ok(game.snapshot().tilt > 0.5);
  el('again').fire('click');
  play(0.1);
  assert.ok(game.snapshot().steps < 30);
});

test('one key restarts, one key plays the demo, one key takes the world back', () => {
  const { window, game, play } = boot();
  window.fire('keydown', { code: 'KeyP' });
  play(2);
  assert.equal(game.snapshot().mode, 'demo');
  assert.ok(game.snapshot().x > 4);
  window.fire('keydown', { code: 'ArrowLeft' });
  play(0.1);
  assert.equal(game.snapshot().mode, 'play');
  window.fire('keyup', { code: 'ArrowLeft' });
  window.fire('keydown', { code: 'KeyR' });
  play(0.1);
  assert.ok(game.snapshot().steps < 30);
});

test('after the first level the card offers the next one; a key or a tap opens it', () => {
  for (const go of [(page) => page.window.fire('keydown', { code: 'Enter' }), (page) => page.el('next').fire('click')]) {
    const page = boot('?demo');
    page.window.fire('keydown', { code: 'Enter' });
    page.play(0.1);
    assert.equal(page.game.snapshot().level, 1, 'not before the level is finished');
    page.play(11.5, 30);
    assert.equal(page.el('next').hidden, false);
    go(page);
    page.play(0.1);
    assert.equal(page.game.snapshot().level, 2);
    assert.equal(page.game.snapshot().steps, 24);
  }
});

test('split and gather work from their touch controls and from the keys', () => {
  const { window, game, play, el } = boot('?level=2');
  window.fire('keydown', { code: 'ArrowRight' });
  play(5);
  assert.equal(game.snapshot().size, 3);
  el('pad-split').fire('pointerdown', { pointerId: 5 });
  el('pad-split').fire('pointerup', { pointerId: 5 });
  play(0.5);
  assert.equal(game.snapshot().blobs.length, 3, 'a tap splits');
  assert.equal(game.snapshot().left, 3);
  play(7);
  el('pad-gather').fire('pointerdown', { pointerId: 6 });
  play(1.5);
  assert.equal(game.snapshot().blobs.length, 1, 'a hold gathers, while the other thumb tilts');
  assert.equal(game.snapshot().size, 6);
  el('pad-gather').fire('pointerup', { pointerId: 6 });
  window.fire('keydown', { code: 'KeyS' });
  play(0.5);
  assert.equal(game.snapshot().blobs.length, 6, 'S splits too');
  window.fire('keyup', { code: 'KeyS' });
  window.fire('keydown', { code: 'KeyG' });
  play(4);
  assert.equal(game.snapshot().blobs.length, 1, 'G gathers too');
});

test('the map is reached by a key and by the ticket, and the level can be played again from the card', () => {
  const page = boot('?level=1');
  page.window.fire('keydown', { code: 'KeyM' });
  assert.equal(page.game.snapshot().screen, 'map');
  pick(page, 1);
  page.el('level').fire('click');
  assert.equal(page.game.snapshot().screen, 'map');
  pick(page, 1);
  playLevelOneByHand(page);
  page.el('again').fire('click');
  page.play(0.1);
  const state = page.game.snapshot();
  assert.deepEqual([state.screen, state.finished, state.stars], ['level', false, null]);
});

test('one control forgets all of it, after asking', () => {
  const storage = fakeStorage();
  const page = boot('', storage);
  pick(page, 1);
  playLevelOneByHand(page);
  page.el('finish-map').fire('click');
  assert.equal(page.el('confirm').hidden, true);
  page.el('forget').fire('click');
  assert.equal(page.el('confirm').hidden, false, 'it asks first');
  assert.ok(storage.kept['dollop.progress']);
  page.el('confirm-no').fire('click');
  assert.equal(page.el('confirm').hidden, true);
  assert.equal(page.game.snapshot().opened, 2, 'kept');
  page.el('forget').fire('click');
  page.el('confirm-yes').fire('click');
  const state = page.game.snapshot();
  assert.deepEqual([state.screen, state.opened, state.here, state.level], ['map', 1, 1, 1]);
  assert.deepEqual(state.progress, { levels: {} });
  assert.equal(storage.kept['dollop.progress'], undefined);
  assert.ok(placesOf(page)[1].includes('data-state="closed"'));
  assert.equal(page.el('confirm').hidden, true);
});

/* ---------- pause, music, sounds ---------- */

test('one key and one button pause; the same key, the same button or the card go on', () => {
  const { window, game, play, el } = boot();
  play(0.5);
  assert.equal(el('paused').hidden, true);
  window.fire('keydown', { code: 'KeyK' });
  assert.equal(game.snapshot().paused, true);
  assert.equal(el('paused').hidden, false);
  assert.equal(el('pause').attributes['aria-pressed'], 'true');
  el('pause').fire('click');
  assert.equal(game.snapshot().paused, false);
  el('pause').fire('click');
  assert.equal(game.snapshot().paused, true);
  el('resume').fire('click');
  assert.equal(game.snapshot().paused, false);
  window.fire('keydown', { code: 'Pause' });
  assert.equal(game.snapshot().paused, true);
  window.fire('keydown', { code: 'KeyP' });
  assert.equal(game.snapshot().mode, 'demo', 'P is still the demo\'s key');
});

test('a pause ends when the level is started again, handed to the demo, left for the map or followed by the next', () => {
  for (const [what, act] of [
    ['R', (page) => page.window.fire('keydown', { code: 'KeyR' })],
    ['P', (page) => page.window.fire('keydown', { code: 'KeyP' })],
    ['the map', (page) => page.el('to-map').fire('click')],
    ['Again', (page) => page.el('restart').fire('click')],
  ]) {
    const page = boot();
    page.play(0.5);
    page.el('pause').fire('click');
    act(page);
    assert.equal(page.game.snapshot().paused, false, what);
    assert.equal(page.el('paused').hidden, true, what);
  }
});

test('on the map the pause key does nothing: there is nothing to pause', () => {
  const page = boot('');
  page.window.fire('keydown', { code: 'KeyK' });
  assert.equal(page.game.snapshot().paused, false);
});

test('music and sounds each have a switch in the options, beside less motion', () => {
  const storage = fakeStorage();
  const { game, el } = boot('?level=1', storage);
  assert.deepEqual([game.snapshot().sound.music, game.snapshot().sound.sounds], [true, true]);
  el('music').fire('click');
  assert.deepEqual([game.snapshot().sound.music, game.snapshot().sound.sounds], [false, true]);
  assert.equal(el('music').attributes['aria-checked'], 'false');
  assert.equal(el('motion').attributes['aria-checked'], 'false', 'the other switches stay where they were');
  el('sounds').fire('click');
  assert.deepEqual([game.snapshot().sound.music, game.snapshot().sound.sounds], [false, false]);
  const again = boot('?level=1', storage);
  assert.deepEqual([again.game.snapshot().sound.music, again.game.snapshot().sound.sounds], [false, false], 'kept over a reload');
  again.el('sounds').fire('click');
  assert.deepEqual([boot('', storage).game.snapshot().sound.music, boot('', storage).game.snapshot().sound.sounds], [false, true]);
});
