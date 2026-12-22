import assert from 'node:assert/strict';
import { test } from 'node:test';
import { level1 } from '../src/core/levels/level1.js';
import { level2 } from '../src/core/levels/level2.js';
import { countStars, isOpen, readProgress, record, starsFor } from '../src/core/progress.js';
import { createWorld } from '../src/core/world.js';

const levels = [level1, level2];

/** A world as it stands at the flag, after `seconds` on the clock with `eaten` berries eaten. */
function finishedWorld(seconds, eaten) {
  return Object.assign(createWorld(level1), { finished: true, clockSteps: seconds * 120, eaten });
}

test('an unfinished level earns nothing, however it stands', () => {
  const world = Object.assign(createWorld(level1), { eaten: 5 });
  assert.deepEqual(starsFor(world), { finish: false, berries: false, par: false });
  assert.equal(countStars(starsFor(world)), 0);
});

test('one star for finishing, one for every berry, one for the par time', () => {
  assert.deepEqual(starsFor(finishedWorld(level1.par + 1, 4)), { finish: true, berries: false, par: false });
  assert.deepEqual(starsFor(finishedWorld(level1.par + 1, 5)), { finish: true, berries: true, par: false });
  assert.deepEqual(starsFor(finishedWorld(level1.par, 4)), { finish: true, berries: false, par: true });
  assert.equal(countStars(starsFor(finishedWorld(level1.par, 5))), 3);
});

test('a run is kept as the most stars and the best time earned on its level', () => {
  let progress = record({}, 1, { stars: 2, time: 20 });
  assert.deepEqual(progress, { 1: { stars: 2, best: 20 } });
  progress = record(progress, 1, { stars: 3, time: 25 });
  assert.deepEqual(progress[1], { stars: 3, best: 20 });
  progress = record(progress, 1, { stars: 1, time: 15 });
  assert.deepEqual(progress[1], { stars: 3, best: 15 });
});

test('a level seen to the flag without a run of the player\'s own is kept with nothing earned', () => {
  assert.deepEqual(record({}, 1), { 1: { stars: 0, best: null } });
  assert.deepEqual(record({ 1: { stars: 2, best: 20 } }, 1), { 1: { stars: 2, best: 20 } });
});

test('recording does not change the progress it was given', () => {
  const before = { 1: { stars: 1, best: 30 } };
  record(before, 1, { stars: 3, time: 10 });
  record(before, 2, { stars: 3, time: 10 });
  assert.deepEqual(before, { 1: { stars: 1, best: 30 } });
});

test('level 1 is open from the start; a level opens when the one before it is finished', () => {
  assert.equal(isOpen({}, levels, 0), true);
  assert.equal(isOpen({}, levels, 1), false);
  assert.equal(isOpen(record({}, 1), levels, 1), true);
  assert.equal(isOpen(record({}, 2), levels, 2), false, 'there is no third level');
});

test('progress comes back from the text it was kept as', () => {
  const progress = record(record({}, 1, { stars: 3, time: 12.5 }), 2);
  assert.deepEqual(readProgress(JSON.stringify(progress)), progress);
});

test('text that is not progress is no progress', () => {
  assert.deepEqual(readProgress(null), {});
  assert.deepEqual(readProgress('not json'), {});
  assert.deepEqual(readProgress('{"1":{"stars":"many"},"2":null,"3":{"stars":2,"best":"soon"},"4":{"stars":1,"best":9}}'), { 4: { stars: 1, best: 9 } });
});
