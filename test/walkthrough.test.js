import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compileWalkthrough, heldAt } from '../src/core/walkthrough.js';
import { BOTH, GATHER, holding, LEFT, NONE, RIGHT } from './helpers.js';

const timeline = compileWalkthrough([
  { step: 10, tilt: 'right' },
  { step: 50, bump: 30 },
  { step: 80, tilt: 'left' },
  { step: 120, tilt: 'level' },
  { step: 130, split: true },
  { step: 140, gather: 20 },
  { step: 150, tilt: 'right' },
]);

test('nothing is held before the first event', () => {
  assert.deepEqual(heldAt(timeline, 0), NONE);
  assert.deepEqual(heldAt(compileWalkthrough([]), 99), NONE);
});

test('a tilt is held from its step until the next event', () => {
  assert.deepEqual(heldAt(timeline, 10), RIGHT);
  assert.deepEqual(heldAt(timeline, 49), RIGHT);
});

test('a bump holds both sides for its steps, then lets go', () => {
  assert.deepEqual(heldAt(timeline, 50), BOTH);
  assert.deepEqual(heldAt(timeline, 79), BOTH);
  assert.deepEqual(heldAt(compileWalkthrough([{ step: 5, bump: 10 }]), 15), NONE);
});

test('a tilt recorded on the step a bump lets go takes over at once', () => {
  assert.deepEqual(heldAt(timeline, 80), LEFT);
  assert.deepEqual(heldAt(timeline, 120), NONE);
});

test('a split is one press: held for a single step', () => {
  assert.deepEqual(heldAt(timeline, 130), holding('split'));
  assert.deepEqual(heldAt(timeline, 131), NONE);
});

test('a gather is held for its steps, next to whatever tilt is held', () => {
  assert.deepEqual(heldAt(timeline, 140), GATHER);
  assert.deepEqual(heldAt(timeline, 155), holding('right', 'gather'));
  assert.deepEqual(heldAt(timeline, 160), RIGHT);
});

test('events may be written in any order: they are played by their steps', () => {
  const shuffled = compileWalkthrough([{ step: 30, tilt: 'left' }, { step: 5, tilt: 'right' }]);
  assert.deepEqual(heldAt(shuffled, 10), RIGHT);
  assert.deepEqual(heldAt(shuffled, 30), LEFT);
});
