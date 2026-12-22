import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { playWalkthrough } from '../src/rules/play.js';
import { isBetter, STARS, starsOf } from '../src/rules/stars.js';

const LEVEL = LEVELS[0];

test('a run earns up to three stars: one for finishing, one for every berry, one for the par', () => {
  assert.deepEqual(STARS, ['finished', 'berries', 'par']);
  assert.deepEqual(starsOf(LEVEL, { finished: true, time: 11, berries: 5 }), { finished: true, berries: true, par: true, count: 3 });
  assert.deepEqual(starsOf(LEVEL, { finished: true, time: 11, berries: 4 }), { finished: true, berries: false, par: true, count: 2 });
  assert.deepEqual(starsOf(LEVEL, { finished: true, time: LEVEL.par + 0.01, berries: 5 }), { finished: true, berries: true, par: false, count: 2 });
  assert.equal(starsOf(LEVEL, { finished: true, time: LEVEL.par, berries: 0 }).count, 2, 'the par itself is in time');
  assert.equal(starsOf(LEVEL, { finished: true, time: 99, berries: 0 }).count, 1);
});

test('a run that does not reach the flag earns nothing, whatever it ate and however quick it was', () => {
  assert.deepEqual(starsOf(LEVEL, { finished: false, time: 1, berries: 5 }), { finished: false, berries: false, par: false, count: 0 });
});

test('every level has a par of its own, and its walkthrough earns all three stars with time to spare', () => {
  for (const level of LEVELS) {
    const result = playWalkthrough(level);
    assert.equal(result.stars, 3, `level ${level.id}`);
    assert.equal(result.berries, result.of);
    assert.ok(level.par >= result.time * 1.2, `level ${level.id}: a par of ${level.par} leaves room over ${result.time}`);
    assert.ok(level.par <= result.time * 1.6, `level ${level.id}: a par of ${level.par} still asks for a good run`);
  }
});

test('a run is better with more stars, then with the shorter time', () => {
  assert.equal(isBetter({ stars: 1, time: 50 }, undefined), true);
  assert.equal(isBetter({ stars: 3, time: 50 }, { stars: 2, time: 10 }), true);
  assert.equal(isBetter({ stars: 2, time: 5 }, { stars: 3, time: 10 }), false);
  assert.equal(isBetter({ stars: 2, time: 9 }, { stars: 2, time: 10 }), true);
  assert.equal(isBetter({ stars: 2, time: 10 }, { stars: 2, time: 10 }), false);
});
