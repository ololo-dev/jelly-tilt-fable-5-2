// Tunes and arrangements to conduct in tests.

import { arrangementOf } from '../../src/sound/arrange.js';
import { tuneFor } from '../../src/sound/tunes.js';

export const REST = { mass: 1, of: 5, eaten: 0, blobs: 1, air: false, lost: false, finished: false };

export const BASE = arrangementOf(REST);

export const meadow = tuneFor('Morning Meadows');

export const map = tuneFor('map');

export const BEAT = 60 / meadow.tempo;
