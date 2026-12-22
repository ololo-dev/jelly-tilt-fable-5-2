import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOLDS, inputAt, inputOf } from '../src/rules/walkthrough.js';

const list = [
  { step: 0, hold: 'right' },
  { step: 100, hold: 'both' },
  { step: 220, hold: 'right', split: true },
  { step: 230, hold: 'none' },
  { step: 300, hold: 'left', gather: true },
];

test('at each step the walkthrough holds its latest entry', () => {
  assert.deepEqual(inputAt(list, 0), { left: false, right: true, split: false, gather: false });
  assert.deepEqual(inputAt(list, 99), { left: false, right: true, split: false, gather: false });
  assert.deepEqual(inputAt(list, 100), { left: true, right: true, split: false, gather: false });
  assert.deepEqual(inputAt(list, 229), { left: false, right: true, split: true, gather: false });
  assert.deepEqual(inputAt(list, 230), { left: false, right: false, split: false, gather: false });
  assert.deepEqual(inputAt(list, 5000), { left: true, right: false, split: false, gather: true });
});

test('before its first entry, and when it is empty, a walkthrough holds nothing', () => {
  const nothing = { left: false, right: false, split: false, gather: false };
  assert.deepEqual(inputAt([{ step: 10, hold: 'left' }], 9), nothing);
  assert.deepEqual(inputAt([], 0), nothing);
});

test('split and gather are recorded next to the tilts and bumps', () => {
  assert.deepEqual(inputOf({ step: 5, hold: 'both', gather: true }), { left: true, right: true, split: false, gather: true });
  assert.deepEqual(inputOf({ step: 5, hold: 'none', split: true }), { left: false, right: false, split: true, gather: false });
});

test('the four holds are the two sides of the world, and cannot be changed', () => {
  assert.deepEqual(HOLDS.none, { left: false, right: false });
  assert.deepEqual(HOLDS.left, { left: true, right: false });
  assert.deepEqual(HOLDS.right, { left: false, right: true });
  assert.deepEqual(HOLDS.both, { left: true, right: true });
  assert.throws(() => { HOLDS.left.right = true; }, TypeError);
});
