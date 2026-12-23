#!/usr/bin/env node
// The `music:` command: one line of JSON for each tune, read from its data. No
// browser, no sound, the same on every run.

import { TUNES, describeTune } from '../src/sound/tunes.js';

for (const tune of TUNES) console.log(JSON.stringify(describeTune(tune)));
