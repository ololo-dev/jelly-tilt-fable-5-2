import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startGame } from '../src/app/game.js';
import { boot } from './helpers/boot.js';
import { fakeStorage } from './helpers/fakeBoard.js';
import { fakeWindow } from './helpers/fakePage.js';

test('less motion is switched on in the options, calms the open level at once and is kept for the next visit', () => {
  const storage = fakeStorage();
  const { window, game, play, el } = boot('?level=1', storage);
  assert.equal(el('options').hidden, true);
  assert.equal(el('motion').attributes['aria-checked'], 'false');
  assert.equal(window.document.body.dataset.motion, 'full');
  el('options-open').fire('click');
  assert.equal(el('options').hidden, false);
  window.fire('keydown', { code: 'ArrowRight' });
  play(1);
  assert.ok(game.snapshot().living.lean > 0.5, 'the picture leans with the world');
  el('motion').fire('click');
  play(0.1);
  const calm = game.snapshot();
  assert.equal(el('motion').attributes['aria-checked'], 'true');
  assert.equal(window.document.body.dataset.motion, 'less');
  assert.deepEqual([calm.living.calm, calm.living.lean], [true, 0]);
  assert.ok(calm.tilt > 0.5, 'the world tilts as before: only the picture stays upright');
  assert.ok(calm.living.plants.every((plant) => plant.bend === 0));
  assert.equal(storage.kept['dollop.motion'], 'less');
  const again = boot('?level=2', storage);
  assert.equal(again.el('motion').attributes['aria-checked'], 'true', 'a page opened again remembers');
  assert.equal(again.game.snapshot().living.calm, true);
  again.el('motion').fire('click');
  assert.equal(storage.kept['dollop.motion'], 'full');
  assert.equal(boot('?level=1', storage).game.snapshot().living.calm, false);
});

test('a device that asks for less motion gets it, until the player chooses otherwise', () => {
  const asking = (storage) => {
    const window = fakeWindow('?level=1');
    window.localStorage = storage;
    window.matchMedia = (query) => ({ matches: query.includes('prefers-reduced-motion') });
    const game = startGame(window);
    window.runFrame(0);
    return { window, game };
  };
  const storage = fakeStorage();
  const first = asking(storage);
  assert.equal(first.game.snapshot().living.calm, true);
  assert.equal(storage.kept['dollop.motion'], undefined, 'nothing was chosen yet');
  first.window.document.getElementById('motion').fire('click');
  assert.equal(asking(storage).game.snapshot().living.calm, false, 'the choice made in the game wins');
});

test('less motion holds from one level to the next', () => {
  const storage = fakeStorage({ 'dollop.motion': 'less' });
  const { game, play, el } = boot('?level=1&demo', storage);
  play(16);
  assert.equal(game.snapshot().level, 2, 'the demo has gone on');
  assert.equal(game.snapshot().living.calm, true);
  assert.equal(el('motion').attributes['aria-checked'], 'true');
});
