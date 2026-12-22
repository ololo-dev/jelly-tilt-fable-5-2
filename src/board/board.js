// The leaderboard as the server holds it: the tables, the judge in front of them and
// the house run that every level's table starts with.

import { playWalkthrough } from '../rules/play.js';
import { judge, readRecording } from './judge.js';
import { cleanName, HOUSE } from './names.js';
import { emptyTables, enter, entryOf, levelTable, tableFor, worldTable } from './tables.js';

function isKeptEntry(entry, name) {
  return entry?.name === name && cleanName(name) === name && [0, 1, 2, 3].includes(entry.stars)
    && Number.isFinite(entry.time) && Number.isInteger(entry.seq) && 'recording' in readRecording(entry.recording);
}

/**
 * The tables from what was kept, whatever state it is in: entries that are not whole are dropped.
 * @param {unknown} kept
 * @returns {import('./tables.js').Tables}
 */
export function readTables(kept) {
  const tables = emptyTables();
  for (const [level, table] of Object.entries(kept?.levels ?? {})) {
    for (const [name, entry] of Object.entries(table ?? {})) {
      if (!isKeptEntry(entry, name)) continue;
      tableFor(tables, level)[name] = entry;
      tables.seq = Math.max(tables.seq, entry.seq);
    }
  }
  return tables;
}

// The house plays every level by its walkthrough, before anyone else: its runs are always there.
function seatHouse(tables, levels) {
  for (const level of levels) {
    const { stars, time } = playWalkthrough(level);
    tableFor(tables, level.id)[HOUSE] = { name: HOUSE, stars, time, seq: 0, recording: level.walkthrough };
  }
}

/**
 * @param {import('../rules/levels.js').Level[]} levels
 * @param {unknown} [kept]  the tables as they were saved, if they were
 */
export function makeBoard(levels, kept = null) {
  const tables = readTables(kept);
  seatHouse(tables, levels);
  const known = (level) => levels.some((one) => one.id === level);
  return {
    /**
     * A run arrives: it is played, and entered if it reached the flag and is the best of its name.
     * @returns {{entered: false, reason: string} | {entered: true, improved: boolean, stars: number, time: number, place: number}}
     */
    submit(sent) {
      const run = judge(levels, sent);
      if (run.refused) return { entered: false, reason: run.refused };
      const { level, ...entry } = run;
      const improved = enter(tables, level, entry);
      return { entered: true, improved, stars: run.stars, time: run.time, place: levelTable(tables, level, run.name).own.place };
    },
    /** The table of a level and the table of the world, with the rows of `name` found in both. */
    tables(level, name) {
      if (!known(level)) return null;
      return { level: { id: level, ...levelTable(tables, level, name) }, world: worldTable(tables, name) };
    },
    /** The recording behind an entry, to be watched. */
    run(level, name) {
      const entry = entryOf(tables, level, name);
      return entry ? { level, name: entry.name, stars: entry.stars, time: entry.time, recording: entry.recording } : null;
    },
    /** What has to be kept to have the same tables after a restart. */
    kept: () => tables,
  };
}
