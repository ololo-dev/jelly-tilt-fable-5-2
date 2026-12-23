import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startGame } from '../src/app/game.js';
import { boot } from './helpers/boot.js';
import { countCalls, fakeWindow } from './helpers/fakePage.js';

test('the game starts, sizes its canvas to the page and draws', () => {
  const { game, play, el } = boot();
  const canvas = el('world');
  assert.equal(canvas.width, 1600, 'never sharper than two device pixels per pixel');
  assert.equal(canvas.height, 900);
  play(0.5);
  assert.ok(countCalls(canvas.context, 'fill') > 100);
  const state = game.snapshot();
  assert.equal(state.mode, 'play');
  assert.equal(state.steps, 120);
  assert.equal(state.outline.length, 24);
  assert.ok(Math.abs(state.x - 3) < 1e-6 && state.grounded);
});

test('opened with ?demo the page plays the level by itself, to the flag', () => {
  const { game, play, el } = boot('?demo');
  play(13, 30);
  const state = game.snapshot();
  assert.equal(state.finished, true);
  assert.equal(state.bumps, 1);
  assert.deepEqual([state.eaten, state.arrived, state.left], [5, 6, 0]);
  assert.equal(el('finish').hidden, false);
  assert.equal(el('finish-time').textContent, '11.00');
  assert.equal(el('finish-berries').textContent, '5/5');
  assert.equal(el('finish-home').textContent, '6');
});

test('the address can ask for a level directly, and for its demo', () => {
  const { game, play } = boot('?level=7&demo');
  play(0.1);
  const state = game.snapshot();
  assert.deepEqual([state.screen, state.level, state.mode], ['level', 7, 'demo']);
  assert.equal(boot('?level=99').game.snapshot().level, 12, 'the last one, when it asks for more');
  assert.equal(boot('?level=x').game.snapshot().level, 1);
});

test('a page that may not keep anything still plays', () => {
  const window = fakeWindow('');
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('no storage here'); } });
  const game = startGame(window);
  window.runFrame(0);
  assert.equal(game.snapshot().screen, 'map');
});
