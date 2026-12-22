// The tables: for every level the best run of each name, and from those the table of
// the world. Pure bookkeeping: no clock and no file. "Earlier" is a count the board
// keeps, one more for every run entered.

import { isBetter } from '../rules/stars.js';

/** How many rows a table shows. */
export const ROWS = 10;

/**
 * @typedef {{name: string, stars: number, time: number, seq: number, recording: object[]}} Entry
 * @typedef {{seq: number, levels: Record<string, Record<string, Entry>>}} Tables
 * @typedef {{place: number, name: string, stars: number, time: number}} Row
 */

/** @returns {Tables} */
export function emptyTables() {
  return { seq: 0, levels: {} };
}

/**
 * The table of a level, made when first asked for. A table has no names but the ones
 * entered in it: not even the ones every object is born with.
 * @returns {Record<string, Entry>}
 */
export function tableFor(tables, level) {
  return (tables.levels[level] ??= Object.create(null));
}

/**
 * Enter a run in the table of its level, unless the name already has a better one there.
 * @param {Tables} tables  changed in place
 * @param {number} level
 * @param {{name: string, stars: number, time: number, recording: object[]}} run
 * @returns {boolean} true when the run is now the name's entry
 */
export function enter(tables, level, run) {
  const table = tableFor(tables, level);
  if (!isBetter(run, table[run.name])) return false;
  tables.seq += 1;
  table[run.name] = { ...run, seq: tables.seq };
  return true;
}

// More stars first, then the shorter time, then the earlier run.
function byRank(a, b) {
  return b.stars - a.stars || a.time - b.time || a.seq - b.seq;
}

/** The entry of a name on a level, if it has one. @returns {Entry | undefined} */
export function entryOf(tables, level, name) {
  const table = tables.levels[level] ?? {};
  return Object.hasOwn(table, name) ? table[name] : undefined;
}

const rowOf = (entry, i) => ({ place: i + 1, name: entry.name, stars: entry.stars, time: entry.time });

// The ten best of a ranked list as rows, and the row of one name wherever it stands.
function tableOf(ranked, name, row = rowOf) {
  const rows = ranked.map(row);
  return { rows: rows.slice(0, ROWS), own: rows.find((entry) => entry.name === name) ?? null };
}

/**
 * The table of a level: its ten best runs, one per name, and where `name` stands.
 * @returns {{rows: Row[], own: Row | null}}
 */
export function levelTable(tables, level, name) {
  return tableOf(Object.values(tables.levels[level] ?? {}).sort(byRank), name);
}

// Every name with the stars of all its levels, the sum of its best times, and when it last got better.
function totals(tables) {
  const names = new Map();
  for (const table of Object.values(tables.levels)) {
    for (const entry of Object.values(table)) {
      const total = names.get(entry.name) ?? { name: entry.name, stars: 0, time: 0, seq: 0, levels: 0 };
      names.set(entry.name, {
        name: entry.name,
        stars: total.stars + entry.stars,
        time: Math.round((total.time + entry.time) * 1000) / 1000,
        seq: Math.max(total.seq, entry.seq),
        levels: total.levels + 1,
      });
    }
  }
  return [...names.values()];
}

/**
 * The table of the world: the ten best names, by the stars of all their levels, then
 * by the shorter sum of their best times.
 * @returns {{rows: (Row & {levels: number})[], own: (Row & {levels: number}) | null}}
 */
export function worldTable(tables, name) {
  return tableOf(totals(tables).sort(byRank), name, (total, i) => ({ ...rowOf(total, i), levels: total.levels }));
}
