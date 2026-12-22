#!/usr/bin/env node
// Records the real game for docs/: a screencast and stills for each round.
//   node tools/capture.js [set...] [--out dir]     sets: demo, split, things, world, board (all of them when none is named)
// The stills are taken when the running game itself reports the moment.

import { film } from './browser.js';

const PHONE = { width: 375, height: 667, touch: true };

/** A world half travelled, put where the page keeps its progress. */
const HALF_WAY = {
  levels: {
    1: { stars: 3, time: 11.2 }, 2: { stars: 2, time: 24.31 }, 3: { stars: 3, time: 18.9 }, 4: { stars: 3, time: 16.45 },
    5: { stars: 1, time: 41.02 }, 6: { stars: 2, time: 19.7 }, 7: { stars: 0, time: null },
  },
};
const KEEP_HALF_WAY = `run:localStorage.setItem('dollop.progress', '${JSON.stringify(HALF_WAY)}')`;

/** Level 1 played by hand: right to the ledge, a full bump once the blob has settled there, right to the flag. */
const LEVEL_1_BY_HAND = ['hold:right', 'until:s.x > 29.2 && Math.abs(s.vx) < 0.2', 'wait:1.2', 'hold:both', 'wait:0.6', 'hold:right', 'until:s.finished', 'hold:none'];

/** A run of level 1 that waits at the ledge until `seconds`, as a recording. */
const bumpAt = (seconds) => [{ step: 0, hold: 'right' }, { step: seconds * 240, hold: 'both' }, { step: seconds * 240 + 120, hold: 'right' }];
/** Other players for the tables: each sends a run of level 1, to be judged like any other. */
const OTHERS = { Mirabelle: 9.5, Quince: 9, 'Sir Seedy': 10.5, 'Old Bramble': 12, '<b>pip</b>': 14 };
const SEND_OTHERS = `run:Promise.all(${JSON.stringify(Object.entries(OTHERS).map(([name, at]) => ({ name, level: 1, recording: bumpAt(at) })))}.map((run) => fetch('/api/runs', { method: 'POST', body: JSON.stringify(run) })))`;

/** What is recorded for each folder of docs/: a list of films (see tools/browser.js). */
const SETS = {
  // Round 1: level 1 in demo mode, from the resting blob to the flag.
  demo: [
    {
      video: 'walkthrough.webm',
      query: '?level=1',
      steps: [
        'wait:2',
        'key:KeyP',
        'until:s.tilt > 0.52 && s.grounded && s.vx > 4 && s.x > 8',
        'shot:01-full-tilt-rolling.png',
        'until:!s.grounded && s.x > 29.7 && s.y > 4.2',
        'shot:02-in-the-air-over-the-ledge.png',
        'until:s.finished',
        'wait:1.5',
        'shot:03-after-the-flag.png',
        'wait:1',
      ],
    },
    { ...PHONE, query: '?level=1', steps: ['hold:right', 'until:s.tilt > 0.52 && s.x > 5', 'shot:04-narrow-screen-touch-controls.png'] },
  ],
  // Round 2: level 2 in demo mode: berries, the squeeze, split, gather, the count at the flag.
  split: [
    {
      video: 'grow-split-gather.webm',
      query: '?level=2',
      steps: [
        'wait:1.5',
        'key:KeyP',
        'until:s.size === 3 && s.x > 14.5 && Math.abs(s.vx) < 0.3',
        'shot:01-grown-blob-stopped-at-the-squeeze.png',
        'until:s.blobs.length === 3 && s.blobs.filter((blob) => blob.x > 15.3 && blob.x < 19.7).length === 3',
        'shot:02-singles-inside-the-squeeze.png',
        'until:s.finished',
        'wait:1.5',
        'shot:03-after-the-second-level.png',
        'wait:1',
      ],
    },
    {
      ...PHONE,
      query: '?level=2',
      steps: [
        'hold:right',
        'until:s.size === 3 && s.x > 14.5',
        'tap:#pad-split',
        'until:s.blobs.length === 3 && s.blobs.some((blob) => blob.x > 16.5)',
        'shot:04-narrow-screen-four-touch-controls.png',
      ],
    },
  ],
  // Round 3: levels 3 to 6 in demo mode, one after another: each new thing acting on the blob.
  things: [
    {
      video: 'four-things.webm',
      query: '?level=3',
      steps: [
        'wait:1.5',
        'key:KeyP',
        'until:s.level === 3 && s.x > 21.5 && s.x < 24.5 && s.vy > 4',
        'shot:01-puffball-throws-the-blob.png',
        'until:s.level === 4 && s.blobs.length === 2 && s.blobs.some((blob) => blob.y > 5.5)',
        'shot:02-wind-carries-the-singles.png',
        'until:s.level === 5 && s.blobs.length === 4 && s.blobs.some((blob) => blob.x > 32)',
        'shot:03-singles-under-the-thorns.png',
        'until:s.level === 6 && s.size === 3 && s.x > 21.6',
        'shot:04-gate-sinks-under-three.png',
        'until:s.level === 6 && s.finished',
        'wait:2',
      ],
    },
    {
      ...PHONE,
      query: '?level=4',
      steps: ['hold:right', 'until:s.x > 9.3 && s.y > 3.2', 'shot:05-narrow-screen-wind-and-controls.png'],
    },
  ],
  // Round 4: the map, level 1 started from it and played by hand, its stars, the next level open on the map.
  world: [
    {
      video: 'world.webm',
      steps: [
        'wait:2.5',
        'tap:.place[data-level="1"]',
        'wait:1',
        ...LEVEL_1_BY_HAND,
        'wait:2.4',
        'shot:03-stars-after-a-level.png',
        'wait:1',
        'tap:#finish-map',
        'wait:3',
        'tap:.place[data-level="2"]',
        'wait:2',
      ],
    },
    { steps: [KEEP_HALF_WAY, 'reload:', 'wait:1', 'shot:01-map-some-finished-some-closed.png'] },
    {
      query: '?level=9&demo',
      steps: ['until:s.blobs.length >= 2 && s.blobs.every((blob) => blob.x > 15 && blob.x < 27)', 'shot:02-late-level-several-things.png'],
    },
    { ...PHONE, steps: [KEEP_HALF_WAY, 'reload:', 'wait:1', 'shot:04-map-on-a-narrow-screen.png'] },
  ],
  // Round 5: a level finished, the name asked for, the run in the table, the table of the world, an entry watched.
  board: [
    {
      video: 'leaderboard.webm',
      steps: [
        SEND_OTHERS,
        'wait:1.5',
        'tap:.place[data-level="1"]',
        'wait:0.6',
        ...LEVEL_1_BY_HAND,
        'until:!document.getElementById("name-ask").hidden',
        'wait:0.8',
        'fill:#name-input=Plum',
        'wait:0.6',
        'shot:01-name-asked-for.png',
        'tap:#name-ok',
        'wait:1.6',
        'tap:#finish-board',
        'wait:2',
        'shot:02-level-table-own-row-marked.png',
        'tap:#board-tab-world',
        'wait:2',
        'shot:03-table-of-the-world.png',
        'tap:#board-tab-level',
        'wait:1.2',
        'tap:[data-watch="Granny Pip"]',
        'until:s.finished',
        'wait:2.5',
        'tap:#finish-map',
        'wait:1.5',
      ],
    },
    {
      ...PHONE,
      steps: [
        SEND_OTHERS,
        "run:localStorage.setItem('dollop.name', 'Plum')",
        `run:fetch('/api/runs', { method: 'POST', body: '${JSON.stringify({ name: 'Plum', level: 1, recording: bumpAt(8.6) })}' })`,
        'reload:',
        'wait:1',
        'tap:#map-board',
        'wait:1.5',
        'shot:04-table-on-a-narrow-screen.png',
      ],
    },
  ],
};

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const out = outAt < 0 ? null : args.splice(outAt, 2)[1];
for (const name of args.length ? args : Object.keys(SETS)) {
  for (const shots of SETS[name]) await film({ out: out ?? `docs/${name}`, ...shots });
  console.log(`Captured ${name} into ${out ?? `docs/${name}`}`);
}
