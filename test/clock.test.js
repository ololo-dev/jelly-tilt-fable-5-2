import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeClock } from '../src/app/clock.js';

const STEP = 1 / 240;

function stepsOver(seconds, framesPerSecond) {
  const clock = makeClock(STEP, 240);
  let steps = 0;
  for (let frame = 0; frame <= seconds * framesPerSecond; frame++) steps += clock.stepsDue(frame / framesPerSecond);
  return steps;
}

test('the first picture starts the clock and owes no steps', () => {
  const clock = makeClock(STEP, 240);
  assert.equal(clock.stepsDue(123.4), 0);
});

test('a page that draws 60 pictures a second takes 4 steps per picture', () => {
  const clock = makeClock(STEP, 240);
  clock.stepsDue(0);
  assert.equal(clock.stepsDue(1 / 60 + 1e-9), 4);
  assert.equal(clock.stepsDue(2 / 60 + 1e-9), 4);
});

test('fewer pictures, the same distance: every frame rate covers the same steps in a second', () => {
  for (const fps of [144, 60, 30, 12, 5]) {
    const steps = stepsOver(3, fps);
    assert.ok(Math.abs(steps - 720) <= 1, `${fps} fps took ${steps} steps in 3 s`);
  }
});

test('uneven pictures lose no time: the remainder is carried to the next one', () => {
  const clock = makeClock(STEP, 240);
  clock.stepsDue(0);
  let steps = 0;
  for (const now of [0.007, 0.031, 0.04, 0.11, 0.25, 0.5]) steps += clock.stepsDue(now);
  assert.equal(steps, 120);
});

test('a page that slept does not fast-forward: at most a second of steps at once', () => {
  const clock = makeClock(STEP, 240);
  clock.stepsDue(0);
  assert.equal(clock.stepsDue(30), 240);
  assert.equal(clock.stepsDue(30 + 1 / 60 + 1e-9), 4, 'and the rest of the nap is forgotten');
});

test('a paused clock skips the time until the next picture', () => {
  const clock = makeClock(STEP, 240);
  clock.stepsDue(0);
  clock.pause();
  assert.equal(clock.stepsDue(100), 0);
  assert.equal(clock.stepsDue(100.5), 120);
});

test('a clock that runs backwards owes nothing', () => {
  const clock = makeClock(STEP, 240);
  clock.stepsDue(10);
  assert.equal(clock.stepsDue(9), 0);
});

test('paused until a known moment, the clock does not start again with a time from before it', () => {
  const clock = makeClock(1 / 240, 240);
  clock.stepsDue(1);
  assert.equal(clock.stepsDue(1.5), 120);
  clock.pause(2);
  assert.equal(clock.stepsDue(1.8), 0, 'a picture that began before the page stood still');
  assert.equal(clock.stepsDue(2.1), 0, 'the first one after starts the clock');
  assert.equal(clock.stepsDue(2.2), 24);
  clock.pause();
  assert.equal(clock.stepsDue(2.25), 0);
  assert.equal(clock.stepsDue(2.35), 24, 'a plain pause forgets only the time until the next picture');
});
