import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEP_RATE, STEP_SECONDS } from '../src/core/constants.js';
import { createStepClock } from '../src/ui/clock.js';

/** Steps taken over a second of wall time, drawn at `pictures` a second. */
function stepsInASecond(pictures) {
  const clock = createStepClock(STEP_SECONDS);
  let steps = 0;
  for (let i = 0; i <= pictures; i++) steps += clock.stepsDue(5000 + (i * 1000) / pictures);
  return steps;
}

test('a second of wall time is 120 steps however fast the page draws', () => {
  for (const pictures of [144, 60, 30, 10, 4]) assert.equal(stepsInASecond(pictures), STEP_RATE);
});

test('the first picture takes no step', () => {
  assert.equal(createStepClock(STEP_SECONDS).stepsDue(123456), 0);
});

test('time too short for a step is kept for the next picture', () => {
  const clock = createStepClock(STEP_SECONDS);
  clock.stepsDue(0);
  assert.equal(clock.stepsDue(5), 0);
  assert.equal(clock.stepsDue(10), 1);
});

test('a long gap is not replayed beyond a second', () => {
  const clock = createStepClock(STEP_SECONDS);
  clock.stepsDue(0);
  assert.equal(clock.stepsDue(60000), STEP_RATE);
});

test('after a rest the hidden time is forgotten', () => {
  const clock = createStepClock(STEP_SECONDS);
  clock.stepsDue(0);
  clock.rest();
  assert.equal(clock.stepsDue(900), 0);
  assert.equal(clock.stepsDue(1000), 12);
});
