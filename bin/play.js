#!/usr/bin/env node
// play: every level's walkthrough under the page's own rules, with no
// browser. One line of JSON for each level.

import { levels } from '../src/core/levels/index.js';
import { playWalkthrough } from '../src/core/session.js';

for (const level of levels) console.log(JSON.stringify(playWalkthrough(level)));
