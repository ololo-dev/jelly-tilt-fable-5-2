import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBoard, readTables } from '../src/board/board.js';
import { HOUSE } from '../src/board/names.js';
import { LEVELS } from '../src/rules/levels.js';
import { playWalkthrough } from '../src/rules/play.js';

const TWO = LEVELS.slice(0, 2);
const WALK = TWO[0].walkthrough;
/** Level 1 the slow way: against the wall first. Two stars. */
const SLOW = [{ step: 0, hold: 'left' }, { step: 1200, hold: 'right' }, { step: 4200, hold: 'both' }, { step: 4320, hold: 'right' }];

test('every level\'s table starts with one entry: the walkthrough, under the name of the house', () => {
  const board = makeBoard(TWO);
  for (const level of TWO) {
    const result = playWalkthrough(level);
    assert.deepEqual(board.tables(level.id, '').level, { id: level.id, rows: [{ place: 1, name: HOUSE, stars: 3, time: result.time }], own: null });
    assert.deepEqual(board.run(level.id, HOUSE).recording, level.walkthrough, 'and it can be watched');
  }
  assert.deepEqual(board.tables(1, HOUSE).world.rows, [{ place: 1, name: HOUSE, stars: 6, time: 31.729, levels: 2 }]);
});

test('a run that is sent is played and entered, and the answer says where it stands', () => {
  const board = makeBoard(TWO);
  const answer = board.submit({ name: 'Ann', level: 1, recording: SLOW });
  assert.equal(answer.entered, true);
  assert.deepEqual([answer.improved, answer.stars, answer.place], [true, 2, 2]);
  const { level, world } = board.tables(1, 'Ann');
  assert.deepEqual(level.rows.map((row) => row.name), [HOUSE, 'Ann']);
  assert.deepEqual(level.own, { place: 2, name: 'Ann', stars: 2, time: answer.time });
  assert.deepEqual(world.own, { place: 2, name: 'Ann', stars: 2, time: answer.time, levels: 1 });
});

test('a slower run by the same name does not replace a better one; a better one does', () => {
  const board = makeBoard(TWO);
  const first = board.submit({ name: 'Ann', level: 1, recording: WALK });
  const second = board.submit({ name: 'Ann', level: 1, recording: SLOW });
  assert.deepEqual([second.entered, second.improved, second.stars, second.place], [true, false, 2, 2]);
  assert.equal(board.tables(1, 'Ann').level.own.time, first.time);
  assert.deepEqual(board.run(1, 'Ann').recording, WALK);
  const other = makeBoard(TWO);
  other.submit({ name: 'Ann', level: 1, recording: SLOW });
  assert.equal(other.submit({ name: 'Ann', level: 1, recording: WALK }).improved, true);
  assert.equal(other.tables(1, 'Ann').level.own.stars, 3);
});

test('with the same stars and time the earlier run stands first: the house before the player who copies it', () => {
  const board = makeBoard(TWO);
  board.submit({ name: 'Copy', level: 1, recording: WALK });
  board.submit({ name: 'Cat', level: 1, recording: WALK });
  assert.deepEqual(board.tables(1, '').level.rows.map((row) => row.name), [HOUSE, 'Copy', 'Cat']);
});

test('a made-up run is refused, and nobody plays as the house', () => {
  const board = makeBoard(TWO);
  assert.deepEqual(board.submit({ name: 'Liar', level: 1, recording: [{ step: 0, hold: 'left' }], time: 1, stars: 3 }), { entered: false, reason: 'not finished' });
  assert.deepEqual(board.submit({ name: HOUSE, level: 1, recording: WALK }), { entered: false, reason: 'house' });
  assert.deepEqual(board.submit({ name: 'Ann', level: 7, recording: WALK }), { entered: false, reason: 'level' });
  assert.equal(board.tables(1, 'Liar').level.rows.length, 1);
  assert.equal(board.tables(7, 'Ann'), null);
  assert.equal(board.run(1, 'Liar'), null);
});

test('the tables survive: a board made from what was kept is the same board', () => {
  const board = makeBoard(TWO);
  board.submit({ name: 'Ann', level: 1, recording: SLOW });
  board.submit({ name: '<b>Bo</b>', level: 1, recording: WALK });
  const kept = JSON.parse(JSON.stringify(board.kept()));
  const again = makeBoard(TWO, kept);
  assert.deepEqual(again.tables(1, 'Ann'), board.tables(1, 'Ann'));
  assert.deepEqual(again.run(1, '<b>Bo</b>'), board.run(1, '<b>Bo</b>'));
  again.submit({ name: 'Cy', level: 1, recording: WALK });
  assert.deepEqual(again.tables(1, '').level.rows.map((row) => row.name), [HOUSE, '<b>Bo</b>', 'Cy', 'Ann'], 'and the count of runs goes on');
});

test('what was kept badly is dropped, entry by entry', () => {
  const good = { name: 'Ann', stars: 2, time: 20, seq: 4, recording: [{ step: 0, hold: 'right' }] };
  const tables = readTables({
    seq: 'many',
    levels: {
      1: { Ann: good, Bo: { ...good, name: 'Other' }, Cy: { ...good, name: 'Cy', stars: 7 }, Di: { ...good, name: 'Di', recording: 'none' }, Ed: null, Flo: { ...good, name: 'Flo', time: '9' } },
      2: null,
    },
  });
  assert.deepEqual(Object.keys(tables.levels[1]), ['Ann']);
  assert.equal(tables.seq, 4);
  for (const nothing of [null, undefined, 'x', { levels: 3 }]) assert.deepEqual(readTables(nothing), { seq: 0, levels: {} });
});
