import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOUSE } from '../src/board/names.js';
import { boot, pick, playLevelOneByHand, finishedWithServer, giveName, rowsOf } from './helpers/boot.js';
import { fakeServer, fakeStorage, settle } from './helpers/fakeBoard.js';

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
