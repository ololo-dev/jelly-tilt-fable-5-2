#!/usr/bin/env node
// Records the real game for docs/: a screencast and stills for each round.
//   node tools/capture.js [set...] [--out dir]     sets: demo, split, things, world, board, living, music (all of them when none is named)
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

/** A world travelled to its end: every level open, so the map shows all three regions out of the mist. */
const ALL_DONE = { levels: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, { stars: 2 + (i % 2), time: 14 + i * 1.37 }])) };
const KEEP_ALL_DONE = `run:localStorage.setItem('dollop.progress', '${JSON.stringify(ALL_DONE)}')`;
/** True when a creature of a kind is busy with a blob near it: a flit in the air, a tuck under its leaf. */
const reacting = (kind) => `s.living.creatures.some((c) => c.kind === '${kind}' && c.hide > 0.9 && s.blobs.some((b) => Math.abs(b.x - c.x) < 2.2))`;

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
        // The first level finished by hand: the tables ask for a name. Not now.
        'until:!document.getElementById("name-ask").hidden',
        'wait:0.8',
        'tap:#name-later',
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
  // The living world: the three regions on the map and in their levels, plants and creatures answering
  // the tilt, the bump and the blob, and the same with less motion.
  living: [
    {
      video: 'living-world.webm',
      steps: [
        KEEP_ALL_DONE, 'reload:', 'wait:3.5',
        'tap:.place[data-level="1"]', 'wait:1.2',
        'hold:left', 'wait:1.3', 'hold:right', 'wait:1.1', 'hold:none', 'wait:0.7',
        'hold:both', 'wait:0.6', 'hold:none', 'wait:1.4',
        'hold:right', 'until:s.x > 21', 'hold:none', 'wait:0.8',
        'key:KeyM', 'wait:1.6',
        'tap:.place[data-level="5"]', 'wait:0.9', 'key:KeyP', `until:${reacting('flit')}`, 'wait:1.8',
        'key:KeyM', 'wait:1.4',
        'tap:.place[data-level="10"]', 'wait:0.9', 'key:KeyP', 'until:s.x > 13', 'wait:0.6',
        'tap:#options-open', 'wait:0.5', 'tap:#motion', 'wait:0.6', 'tap:#options-open', 'wait:4.5',
        'tap:#options-open', 'wait:0.4', 'tap:#motion', 'wait:0.4', 'tap:#options-open', 'wait:2',
      ],
    },
    { query: '?level=3&demo', steps: ['until:s.x > 15.5 && s.grounded', 'shot:01-morning-meadows-level-3.png'] },
    { query: '?level=6&demo', steps: ['until:s.x > 13.5 && s.grounded', 'shot:02-amber-thicket-level-6.png'] },
    { query: '?level=10&demo', steps: ['until:s.x > 12.5 && s.grounded', 'shot:03-frosted-heights-level-10.png'] },
    { query: '?level=5&demo', steps: [`until:${reacting('flit')} && s.living.creatures.some((c) => c.kind === 'flit' && c.airY > 1.6)`, 'shot:04-a-flit-flees-the-blob.png'] },
    {
      query: '?level=7',
      steps: ['wait:0.5', 'tap:#options-open', 'tap:#motion', 'tap:#options-open', 'hold:right', 'until:s.tilt > 0.52 && s.x > 5.5', 'shot:05-less-motion-level-upright-arrow-for-gravity.png'],
    },
    { width: 375, height: 812, touch: true, query: '?level=9', steps: ['hold:right', 'until:s.tilt > 0.52 && s.x > 6', 'shot:06-narrow-screen-touch-controls.png'] },
  ],
  // Music, sounds and pause: what of them can be seen. The switches in the options on a wide and on a
  // narrow screen, the game paused, and the page before the first touch, when sound still waits.
  music: [
    { query: '?level=3', steps: ['hold:right', 'until:s.x > 8 && s.sound.beats > 3', 'hold:none', 'tap:#options-open', 'wait:3.5', 'shot:01-sound-controls-wide-screen.png'] },
    {
      width: 375, height: 812, touch: true, query: '?level=6',
      steps: ['tap:#options-open', 'until:s.sound.beats > 3', 'tap:#music', 'wait:3.5', 'shot:02-sound-controls-narrow-screen.png'],
    },
    { query: '?level=10&demo', steps: ['key:KeyX', 'until:s.x > 12.5 && s.grounded', 'key:KeyK', 'wait:0.6', 'shot:03-the-game-paused.png'] },
    { steps: ['wait:3', 'shot:04-before-the-first-touch-sound-waits.png'] },
  ],
};

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const out = outAt < 0 ? null : args.splice(outAt, 2)[1];
for (const name of args.length ? args : Object.keys(SETS)) {
  for (const shots of SETS[name]) await film({ out: out ?? `docs/${name}`, ...shots });
  console.log(`Captured ${name} into ${out ?? `docs/${name}`}`);
}
