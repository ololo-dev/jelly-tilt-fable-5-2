// The plants of a level for tests: grown, and measured.

import { growPlants } from '../../src/view/plantBeds.js';
import { buildScenery } from '../../src/view/scenery.js';

export const plantsOf = (level) => growPlants(level, buildScenery(level).groundRuns);

export const ALL = { min: -1e9, max: 1e9 };

export const QUIET = { tilt: 0, time: 0, feet: [] };
