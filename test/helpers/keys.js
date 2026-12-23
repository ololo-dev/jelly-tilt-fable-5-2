// The keys of the tunes, and what a run of play events sounds like in one of them, for tests.

import { keyOf } from '../../src/sound/notes.js';
import { soundsOf } from '../../src/sound/sfx.js';

export const G = keyOf('G major');

export const PLAY = { eaten: 1, of: 5 };

export const EVENTS = {
  bump: { type: 'bump', power: 1, thrown: [1] },
  land: { type: 'land', blob: 1, speed: 5 },
  bounce: { type: 'bounce', blob: 1, speed: 4 },
  eat: { type: 'eat', blob: 1 },
  split: { type: 'split', size: 3 },
  join: { type: 'join', blob: 1, size: 3 },
  lost: { type: 'lost', size: 1 },
  sting: { type: 'sting', blob: 1 },
  open: { type: 'open' },
  home: { type: 'home', blob: 1 },
  finish: { type: 'finish', time: 12 },
};

export const notesFor = (event, key = G, play = PLAY) => soundsOf([event], key, play).flatMap((sound) => sound.notes);
