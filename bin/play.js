#!/usr/bin/env node
// The `play:` command: plays every level's walkthrough with no browser and prints
// one line of JSON for each.

import { LEVELS } from '../src/rules/levels.js';
import { playWalkthrough } from '../src/rules/play.js';

for (const level of LEVELS) console.log(JSON.stringify(playWalkthrough(level)));
