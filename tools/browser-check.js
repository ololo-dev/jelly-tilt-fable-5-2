#!/usr/bin/env node
// Checks the scenarios that need a real browser: layout without scrolling on
// narrow screens, real key and touch events, the page's clock, the map and the
// tables, the living world, the sound and the pause. The checks themselves are
// in tools/checks/, by subject.
//   node tools/browser-check.js            all of them, in order
//   node tools/browser-check.js pause map  only those whose name holds one of the words

import { checkBoard } from './checks/board.js';
import { checkClock, checkKeys, checkSoftOutline, checkSplitAndGather, checkTouch } from './checks/controls.js';
import { checkCreatures } from './checks/creatures.js';
import { checkWorld } from './checks/journey.js';
import { checkCardFits, checkFits, checkMapFits } from './checks/layout.js';
import { checkLessMotion, checkNothingHidden } from './checks/living.js';
import { checkPause } from './checks/pause.js';
import { checkPlants } from './checks/plants.js';
import { checkTunesRendered } from './checks/rendered.js';
import { DESKTOP, PHONE, PHONE_ON_ITS_SIDE } from './checks/screens.js';
import { checkMusicFollows, checkRollingAndLost, checkSilenceThenSound } from './checks/sound.js';
import { checkSwitchesByTouch } from './checks/switches.js';

const SCREENS = [[PHONE, 'phone upright'], [PHONE_ON_ITS_SIDE, 'phone on its side'], [DESKTOP, 'desktop']];

const CHECKS = [
  ...SCREENS.map(([screen, label]) => [`the level fits: ${label}`, () => checkFits(screen, label)]),
  ['keys', checkKeys],
  ['touch', checkTouch],
  ['clock', checkClock],
  ['soft outline', checkSoftOutline],
  ['split and gather', checkSplitAndGather],
  ...SCREENS.map(([screen, label]) => [`the map fits: ${label}`, () => checkMapFits({ ...screen, query: '' }, label)]),
  ...SCREENS.map(([screen, label]) => [`the card fits: ${label}`, () => checkCardFits(screen, label)]),
  ['the world: map, stars, progress', checkWorld],
  ['the board', checkBoard],
  ['plants', checkPlants],
  ['creatures', checkCreatures],
  ['less motion', checkLessMotion],
  ['nothing hidden', checkNothingHidden],
  ['sound: silence, then sound', checkSilenceThenSound],
  ['sound: the music follows', checkMusicFollows],
  ['sound: rolling and a lost blob', checkRollingAndLost],
  ['sound: switches by touch', checkSwitchesByTouch],
  ['pause', checkPause],
  ['sound: the tunes rendered', checkTunesRendered],
];

const words = process.argv.slice(2);
const asked = CHECKS.filter(([name]) => words.length === 0 || words.some((word) => name.includes(word)));
for (const [, check] of asked) await check();

console.log(words.length === 0 ? 'All browser checks passed.' : `${asked.length} of ${CHECKS.length} browser checks passed.`);
