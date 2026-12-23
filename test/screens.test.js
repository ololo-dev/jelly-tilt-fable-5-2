import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boot, pick, playLevelOneByHand, placesOf } from './helpers/boot.js';
import { fakeStorage } from './helpers/fakeBoard.js';

test('the game opens on the map: every level in order with its name, the first one open, the rest closed', () => {
  const page = boot('');
  const state = page.game.snapshot();
  assert.deepEqual([state.screen, state.here, state.opened], ['map', 1, 1]);
  assert.equal(page.el('map').hidden, false);
  assert.equal(page.window.document.body.dataset.screen, 'map');
  const places = placesOf(page);
  assert.equal(places.length, 12);
  places.forEach((place, i) => assert.ok(place.includes(`data-level="${i + 1}"`), 'in order'));
  assert.ok(places[0].includes('Morning Meadow') && places[0].includes('data-state="open"') && places[0].includes('data-here'));
  assert.ok(places[11].includes('Jam Summit'));
  for (const place of places.slice(1)) assert.ok(place.includes('data-state="closed"') && place.includes(' disabled'));
  assert.equal(page.el('map-total').textContent, '0/36');
});

test('while the map is up the level waits, and the keys of the level do nothing', () => {
  const page = boot('');
  page.window.fire('keydown', { code: 'ArrowRight' });
  const pressed = page.window.fire('keydown', { code: 'KeyP' });
  page.play(1);
  const state = page.game.snapshot();
  assert.deepEqual([state.steps, state.tilt, state.mode], [0, 0, 'play']);
  assert.equal(pressed.prevented, false, 'the key is left to the page');
});

test('an open level is started from the map, a closed one is not', () => {
  const page = boot('');
  pick(page, 2, true);
  pick(page, 5);
  assert.equal(page.game.snapshot().screen, 'map', 'level 5 is out of reach, whatever is clicked');
  pick(page, 1);
  page.play(0.5);
  const state = page.game.snapshot();
  assert.deepEqual([state.screen, state.level], ['level', 1]);
  assert.ok(state.steps > 100, 'and it runs');
  assert.equal(page.el('map').hidden, true);
});

test('a level finished by hand shows its stars, the time against the par and the berries, and opens the next', () => {
  const page = boot('', fakeStorage());
  pick(page, 1);
  playLevelOneByHand(page);
  const state = page.game.snapshot();
  assert.deepEqual([state.finished, state.stars, state.counted, state.opened], [true, 3, true, 2]);
  assert.equal(page.el('finish').hidden, false);
  for (const star of ['star-0', 'star-1', 'star-2']) assert.equal(page.el(star).attributes['data-earned'], '');
  assert.equal(page.el('finish-stars').dataset.earned, '3');
  assert.equal(page.el('finish-par').textContent, '15.00');
  assert.equal(page.el('finish-berries').textContent, '5/5');
  assert.equal(page.el('finish-time').textContent, state.time.toFixed(2));
  assert.equal(page.el('finish-note').textContent, 'Your best run of this level.');
  assert.equal(page.el('next').hidden, false);
});

test('a run that misses a berry or the par misses that star', () => {
  const page = boot('?level=1');
  page.window.fire('keydown', { code: 'ArrowLeft' });
  page.play(6);
  page.window.fire('keyup', { code: 'ArrowLeft' });
  playLevelOneByHand(page);
  const state = page.game.snapshot();
  assert.equal(state.finished, true);
  assert.equal(state.stars, 2, 'six seconds went by leaning on the wall: the par is gone');
  assert.equal(page.el('star-2').attributes['data-earned'], undefined);
  assert.equal(page.el('star-1').attributes['data-earned'], '');
});

test('from the card the player returns to the map: the level shows its stars and best time, the next is open and the player stands there', () => {
  const page = boot('', fakeStorage());
  pick(page, 1);
  playLevelOneByHand(page);
  const best = page.game.snapshot().time.toFixed(2);
  page.el('finish-map').fire('click');
  const state = page.game.snapshot();
  assert.deepEqual([state.screen, state.here], ['map', 2]);
  const places = placesOf(page);
  assert.ok(places[0].includes('data-state="done"') && places[0].includes('data-stars="3"') && places[0].includes(`>${best}<`));
  assert.ok(places[1].includes('data-state="open"') && places[1].includes('data-here'));
  assert.ok(places[2].includes('data-state="closed"'));
  assert.equal(page.el('map-total').textContent, '3/36');
  const travelled = page.el('map-scenery').innerHTML.split('data-travelled').length - 1;
  assert.equal(travelled, 1, 'the path is travelled as far as the second level');
  pick(page, 2);
  assert.equal(page.game.snapshot().level, 2);
});

test('finished levels, stars and best times are kept: a page opened again shows the same map', () => {
  const storage = fakeStorage();
  const first = boot('', storage);
  pick(first, 1);
  playLevelOneByHand(first);
  const time = Math.round(first.game.snapshot().time * 1000) / 1000;
  assert.deepEqual(JSON.parse(storage.kept['dollop.progress']), { levels: { 1: { stars: 3, time } } });
  const again = boot('', storage);
  const state = again.game.snapshot();
  assert.deepEqual([state.screen, state.opened, state.here], ['map', 2, 2]);
  assert.deepEqual(state.progress.levels[1], { stars: 3, time });
  assert.ok(placesOf(again)[0].includes('data-stars="3"'));
});

test('a level watched in demo mode opens the next one, and earns no stars', () => {
  const storage = fakeStorage();
  const page = boot('?demo', storage);
  page.play(12, 30);
  assert.equal(page.el('finish-note').textContent, 'Watched, not earned: play it yourself for the stars.');
  assert.equal(page.el('finish-stars').dataset.earned, '3', 'the card shows what the walkthrough earns');
  assert.deepEqual(JSON.parse(storage.kept['dollop.progress']), { levels: { 1: { stars: 0, time: null } } });
  page.el('finish-map').fire('click');
  const places = placesOf(page);
  assert.ok(places[0].includes('data-state="passed"') && places[0].includes('data-stars="0"'));
  assert.ok(places[1].includes('data-state="open"'));
});

test('a resized page lays the map out again', () => {
  const page = boot('');
  const before = page.el('map-places').innerHTML;
  page.el('map').clientWidth = 375;
  page.el('map').clientHeight = 667;
  page.window.fire('resize');
  assert.notEqual(page.el('map-places').innerHTML, before);
  assert.equal(page.el('map').style.values['--token'], '58.9px');
});
