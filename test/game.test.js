import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startGame } from '../src/app/game.js';
import { HOUSE } from '../src/board/names.js';
import { fakeServer, fakeStorage, settle } from './helpers/fakeBoard.js';
import { countCalls, fakeWindow } from './helpers/fakePage.js';

/** Start the game on a stand-in page and run it for a while at a given frame rate. */
function boot(search = '?level=1', storage = undefined, server = undefined) {
  const window = fakeWindow(search);
  window.localStorage = storage;
  if (server) window.fetch = server.fetch;
  const game = startGame(window);
  let frames = 0;
  // Frame times are whole multiples of 1/240 s, so the steps taken can be counted exactly.
  const play = (seconds, fps = 60) => {
    for (let frame = 0; frame < seconds * fps; frame++) window.runFrame((frames += 240 / fps) / 240);
  };
  window.runFrame(0);
  return { window, game, play, el: (id) => window.document.getElementById(id) };
}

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

test('the address can ask for a level directly, and for its demo', () => {
  const { game, play } = boot('?level=7&demo');
  play(0.1);
  const state = game.snapshot();
  assert.deepEqual([state.screen, state.level, state.mode], ['level', 7, 'demo']);
  assert.equal(boot('?level=99').game.snapshot().level, 12, 'the last one, when it asks for more');
  assert.equal(boot('?level=x').game.snapshot().level, 1);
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

/* ---------- the map, the stars and what is kept ---------- */

/** A tap on the place of a level on the map. */
function pick(page, level, disabled = false) {
  const button = { disabled, dataset: { level: String(level) } };
  page.el('map-places').fire('click', { target: { closest: () => button } });
}

/** Level 1 by hand: right to the ledge, a full bump, right to the flag. */
function playLevelOneByHand(page) {
  page.window.fire('keydown', { code: 'ArrowRight' });
  page.play(7);
  page.window.fire('keydown', { code: 'ArrowLeft' });
  page.play(0.5);
  page.window.fire('keyup', { code: 'ArrowLeft' });
  page.play(5);
  page.window.fire('keyup', { code: 'ArrowRight' });
}

const placesOf = (page) => page.el('map-places').innerHTML.split('<li').slice(1);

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

test('a page that may not keep anything still plays', () => {
  const window = fakeWindow('');
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('no storage here'); } });
  const game = startGame(window);
  window.runFrame(0);
  assert.equal(game.snapshot().screen, 'map');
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

/* ---------- the leaderboard ---------- */

/** Level 1 finished by hand on a page that has a server behind it; the stars have been shown. */
function finishedWithServer(kept = {}) {
  const server = fakeServer();
  const storage = fakeStorage(kept);
  const page = boot('', storage, server);
  pick(page, 1);
  playLevelOneByHand(page);
  page.play(2.5);
  return { page, server, storage };
}

const giveName = (page, name) => {
  page.el('name-input').value = name;
  page.el('name-form').fire('submit');
};

const rowsOf = (page) => page.el('board-rows').innerHTML.split('<li').slice(1);

test('the first time a level is finished the game asks for a name, once, after the stars', async () => {
  const { page, server, storage } = finishedWithServer();
  assert.equal(page.el('name-ask').hidden, false);
  assert.equal(server.calls.length, 0, 'nothing is sent before there is a name');
  giveName(page, '');
  assert.equal(page.el('name-ask').hidden, false, 'an empty name is not taken');
  giveName(page, 'a name too long');
  assert.equal(page.el('name-ask').hidden, false);
  giveName(page, 'Ann');
  assert.equal(page.el('name-ask').hidden, true);
  assert.equal(storage.kept['dollop.name'], 'Ann');
  await settle();
  assert.equal(page.el('finish-place').textContent, 'On the tables: 1st on this level.', 'a shade quicker than the house');
  assert.equal(server.board.tables(1, 'Ann').level.own.stars, 3);
  page.el('again').fire('click');
  page.play(0.2);
  assert.equal(page.el('finish-place').textContent, '');
  playLevelOneByHand(page);
  page.play(1);
  await settle();
  assert.equal(page.el('name-ask').hidden, true, 'it does not ask again');
  assert.ok(page.el('finish-place').textContent.includes('1st on this level'));
});

test('what the server enters is what its own play of the recording gives', async () => {
  const { page, server } = finishedWithServer({ 'dollop.name': 'Ann' });
  await settle();
  const state = page.game.snapshot();
  const own = server.board.tables(1, 'Ann').level.own;
  assert.deepEqual([own.stars, own.time], [state.stars, Math.round(state.time * 1000) / 1000]);
});

test('the tables open from the page after a level: the level\'s table with the player\'s row marked, and the world\'s', async () => {
  const { page } = finishedWithServer({ 'dollop.name': 'Ann' });
  await settle();
  page.el('finish-board').fire('click');
  assert.equal(page.el('board').hidden, false);
  await settle();
  assert.equal(page.el('board-title').textContent, '1 · Morning Meadow');
  const rows = rowsOf(page);
  assert.equal(rows.length, 2);
  assert.ok(rows[0].includes('>Ann<') && rows[0].includes('data-own'));
  assert.ok(rows[1].includes(`>${HOUSE}<`) && !rows[1].includes('data-own'));
  page.el('board-tab-world').fire('click');
  await settle();
  assert.ok(rowsOf(page)[1].includes('>Ann<') && rowsOf(page)[1].includes('data-own'));
  page.el('board-close').fire('click');
  assert.equal(page.el('board').hidden, true);
});

test('the tables open from the map too, at the level where the player stands; T opens them in a level', async () => {
  const { page } = finishedWithServer({ 'dollop.name': 'Ann' });
  page.el('finish-map').fire('click');
  page.el('map-board').fire('click');
  await settle();
  assert.equal(page.el('board-title').textContent, '2 · Bramble Burrow');
  page.el('board-close').fire('click');
  pick(page, 1);
  page.play(0.5);
  page.window.fire('keydown', { code: 'KeyT' });
  await settle();
  assert.equal(page.el('board').hidden, false);
  assert.equal(page.el('board-title').textContent, '1 · Morning Meadow');
  const steps = page.game.snapshot().steps;
  page.window.fire('keydown', { code: 'ArrowRight' });
  page.play(1);
  assert.equal(page.game.snapshot().steps, steps, 'the level waits while the tables are open');
});

test('an entry of a table is watched: its recording plays in its level, and the map brings the player back', async () => {
  const { page } = finishedWithServer({ 'dollop.name': 'Ann' });
  page.el('finish-map').fire('click');
  page.el('map-board').fire('click');
  await settle();
  page.el('board-rows').fire('click', { target: { closest: () => ({ dataset: { watch: HOUSE } }) } });
  await settle();
  assert.equal(page.el('board').hidden, true);
  let state = page.game.snapshot();
  assert.deepEqual([state.screen, state.level, state.mode], ['level', 2, 'demo']);
  let most = 0;
  for (let second = 0; second < 24; second++) {
    page.play(1, 30);
    most = Math.max(most, page.game.snapshot().blobs.length);
  }
  state = page.game.snapshot();
  assert.deepEqual([state.finished, state.arrived, most], [true, 6, 3], 'the house run of level 2: split, gathered, six home');
  assert.equal(page.el('finish-title').textContent, `The run of ${HOUSE}`);
  assert.equal(page.el('finish-place').textContent, '');
  page.play(4, 30);
  assert.equal(page.game.snapshot().level, 2, 'a watched run does not go on to the next level');
  page.el('finish-map').fire('click');
  state = page.game.snapshot();
  assert.deepEqual([state.screen, state.here, state.opened], ['map', 2, 2]);
  assert.deepEqual(Object.keys(state.progress.levels), ['1'], 'nothing was earned by watching');
});

test('the name can be changed from the tables, and the table then marks the new one', async () => {
  const { page, storage, server } = finishedWithServer({ 'dollop.name': 'Ann' });
  await settle();
  server.board.submit({ name: 'Bo', level: 1, recording: server.board.run(1, HOUSE).recording });
  page.el('finish-board').fire('click');
  await settle();
  assert.equal(page.el('board-name').textContent, 'Ann');
  page.el('board-rename').fire('click');
  assert.equal(page.el('name-ask').hidden, false);
  assert.equal(page.el('name-input').value, 'Ann');
  giveName(page, 'Bo');
  await settle();
  assert.equal(storage.kept['dollop.name'], 'Bo');
  assert.equal(page.el('board-name').textContent, 'Bo');
  assert.deepEqual(rowsOf(page).map((row) => [row.includes('>Bo<'), row.includes('data-own')]), [[false, false], [false, false], [true, true]]);
});

test('when the server cannot be reached the game is played as before, and the page says the tables are out of reach', async () => {
  const server = fakeServer();
  server.down = true;
  const storage = fakeStorage({ 'dollop.name': 'Ann' });
  const page = boot('', storage, server);
  pick(page, 1);
  playLevelOneByHand(page);
  page.play(1);
  await settle();
  const state = page.game.snapshot();
  assert.deepEqual([state.finished, state.stars, state.opened], [true, 3, 2]);
  assert.equal(page.el('finish-place').textContent, 'The tables are out of reach. Your stars are kept here.');
  assert.ok(storage.kept['dollop.progress'].includes('"stars":3'));
  page.el('finish-board').fire('click');
  await settle();
  assert.equal(page.el('board-note').textContent, 'The tables are out of reach. Your stars are kept here.');
  assert.equal(rowsOf(page).length, 0);
});

test('a run watched in demo mode is not sent', async () => {
  const server = fakeServer();
  const page = boot('?demo', fakeStorage({ 'dollop.name': 'Ann' }), server);
  page.play(13, 30);
  await settle();
  assert.equal(page.game.snapshot().finished, true);
  assert.equal(server.calls.length, 0);
});
