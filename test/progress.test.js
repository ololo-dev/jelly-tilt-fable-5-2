import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyProgress, markPassed, openedCount, readProgress, recordRun, totalStars } from '../src/rules/progress.js';

const run = (level, stars, time) => ({ level, stars, time, finished: true });

test('level 1 is open from the start; a level opens when the one before it is finished', () => {
  let progress = emptyProgress();
  assert.equal(openedCount(progress, 12), 1);
  progress = recordRun(progress, run(1, 2, 14));
  assert.equal(openedCount(progress, 12), 2);
  progress = recordRun(progress, run(3, 3, 14));
  assert.equal(openedCount(progress, 12), 2, 'level 3 finished some other way does not open the fourth past the second');
  progress = recordRun(progress, run(2, 1, 30));
  assert.equal(openedCount(progress, 12), 4);
  assert.equal(openedCount(progress, 3), 3, 'never more than there are');
});

test('the best run of a level is kept: more stars first, then the shorter time', () => {
  let progress = recordRun(emptyProgress(), run(1, 2, 14));
  assert.deepEqual(progress.levels[1], { stars: 2, time: 14 });
  const same = recordRun(progress, run(1, 2, 15));
  assert.equal(same, progress, 'a slower run changes nothing');
  progress = recordRun(progress, run(1, 2, 13));
  assert.deepEqual(progress.levels[1], { stars: 2, time: 13 });
  progress = recordRun(progress, run(1, 3, 20));
  assert.deepEqual(progress.levels[1], { stars: 3, time: 20 });
  assert.equal(recordRun(progress, run(1, 2, 5)), progress);
});

test('a level watched in demo mode is passed without stars; a run by hand then takes its place', () => {
  let progress = markPassed(emptyProgress(), 1);
  assert.deepEqual(progress.levels[1], { stars: 0, time: null });
  assert.equal(openedCount(progress, 12), 2);
  assert.equal(markPassed(progress, 1), progress);
  progress = recordRun(progress, run(1, 1, 40));
  assert.deepEqual(progress.levels[1], { stars: 1, time: 40 });
  assert.equal(markPassed(progress, 1), progress, 'watching it afterwards takes nothing away');
});

test('the stars of the world are the stars of its levels added up', () => {
  let progress = recordRun(emptyProgress(), run(1, 3, 12));
  progress = markPassed(recordRun(progress, run(2, 2, 25)), 3);
  assert.equal(totalStars(progress), 5);
  assert.equal(totalStars(emptyProgress()), 0);
});

test('what was kept is read back whatever state it is in', () => {
  const kept = { levels: { 1: { stars: 3, time: 11.2, extra: 1 }, 2: { stars: 0, time: null }, 3: { stars: 9, time: 1 }, 4: { stars: 1, time: 'soon' }, 5: null, 6: { stars: 1.5, time: 3 }, 7: { stars: 1, time: -2 } } };
  assert.deepEqual(readProgress(kept), { levels: { 1: { stars: 3, time: 11.2 }, 2: { stars: 0, time: null } } });
  for (const nothing of [null, undefined, 'x', 7, {}, { levels: null }]) assert.deepEqual(readProgress(nothing), emptyProgress());
});
