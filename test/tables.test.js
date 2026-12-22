import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyTables, enter, entryOf, levelTable, ROWS, worldTable } from '../src/board/tables.js';

const run = (name, stars, time) => ({ name, stars, time, recording: [] });

function tablesWith(...runs) {
  const tables = emptyTables();
  for (const [level, name, stars, time] of runs) enter(tables, level, run(name, stars, time));
  return tables;
}

test('a table ranks by more stars first, then the shorter time, then the earlier run', () => {
  const tables = tablesWith([1, 'Slow3', 3, 20], [1, 'Fast2', 2, 5], [1, 'Fast3', 3, 12], [1, 'Tie A', 2, 9], [1, 'Tie B', 2, 9]);
  const { rows } = levelTable(tables, 1, '');
  assert.deepEqual(rows.map((row) => row.name), ['Fast3', 'Slow3', 'Fast2', 'Tie A', 'Tie B']);
  assert.deepEqual(rows.map((row) => row.place), [1, 2, 3, 4, 5]);
  assert.deepEqual(rows[0], { place: 1, name: 'Fast3', stars: 3, time: 12 });
});

test('one entry per name: a better run takes the place of the old one, a slower one does not', () => {
  const tables = tablesWith([1, 'Ann', 2, 15]);
  assert.equal(enter(tables, 1, run('Ann', 2, 16)), false);
  assert.equal(enter(tables, 1, run('Ann', 1, 3)), false, 'fewer stars is not better, however quick');
  assert.deepEqual(levelTable(tables, 1, 'Ann').rows, [{ place: 1, name: 'Ann', stars: 2, time: 15 }]);
  assert.equal(enter(tables, 1, run('Ann', 2, 14)), true);
  assert.equal(enter(tables, 1, run('Ann', 3, 30)), true);
  assert.deepEqual(levelTable(tables, 1, 'Ann').rows, [{ place: 1, name: 'Ann', stars: 3, time: 30 }]);
  assert.equal(entryOf(tables, 1, 'Ann').seq, 3, 'the third run that was entered');
});

test('a table shows ten rows; a name outside them still learns its place', () => {
  const tables = emptyTables();
  for (let i = 1; i <= 14; i++) enter(tables, 2, run(`P${i}`, 3, 10 + i));
  const table = levelTable(tables, 2, 'P13');
  assert.equal(ROWS, 10);
  assert.equal(table.rows.length, 10);
  assert.equal(table.rows.at(-1).name, 'P10');
  assert.deepEqual(table.own, { place: 13, name: 'P13', stars: 3, time: 23 });
  assert.deepEqual(levelTable(tables, 2, 'P2').own, { place: 2, name: 'P2', stars: 3, time: 12 });
  assert.equal(levelTable(tables, 2, 'Nobody').own, null);
  assert.deepEqual(levelTable(tables, 9, 'P2'), { rows: [], own: null }, 'a level nobody played');
});

test('the table of the world adds up the stars of all levels, then the best times', () => {
  const tables = tablesWith([1, 'Ann', 3, 10], [2, 'Ann', 2, 20.5], [1, 'Bo', 3, 9], [2, 'Bo', 2, 30], [1, 'Cy', 3, 8], [3, 'Cy', 3, 8]);
  const { rows, own } = worldTable(tables, 'Bo');
  assert.deepEqual(rows, [
    { place: 1, name: 'Cy', stars: 6, time: 16, levels: 2 },
    { place: 2, name: 'Ann', stars: 5, time: 30.5, levels: 2 },
    { place: 3, name: 'Bo', stars: 5, time: 39, levels: 2 },
  ]);
  assert.deepEqual(own, rows[2]);
  assert.equal(worldTable(tables, 'Nobody').own, null);
});

test('the table of the world shows the ten best names, and the place of one outside them', () => {
  const tables = emptyTables();
  for (let i = 1; i <= 12; i++) enter(tables, 1, run(`P${i}`, 1, i));
  const table = worldTable(tables, 'P12');
  assert.equal(table.rows.length, 10);
  assert.equal(table.own.place, 12);
});

test('names are only ever names: one called like a part of every object is a row like any other', () => {
  const tables = tablesWith([1, 'constructor', 1, 5], [1, '__proto__', 2, 5], [1, 'toString', 3, 5]);
  assert.deepEqual(levelTable(tables, 1, '__proto__').rows.map((row) => row.name), ['toString', '__proto__', 'constructor']);
  assert.equal(entryOf(tables, 1, 'hasOwnProperty'), undefined);
  assert.equal(entryOf(tables, 1, 'constructor').stars, 1);
});
