import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeSession } from '../src/app/session.js';
import { snapshotOf } from '../src/app/snapshot.js';
import { LEVELS } from '../src/rules/levels.js';
import { makeView } from '../src/view/view.js';
import { boot } from './helpers/boot.js';

const SOUND = { audio: { snapshot: () => ({ state: 'waiting' }) }, pause: { byHand: false } };

function snapshotAt(index, steps = 0, hands = { left: false, right: false }) {
  const session = makeSession(LEVELS, index);
  for (let i = 0; i < steps; i++) session.step(hands);
  return snapshotOf(session, makeView(session.level, false), { now: 'level', here: index }, SOUND);
}

test('the snapshot tells where the game is: the level, its world, the first blob and its outline', () => {
  const state = snapshotAt(0, 240);
  assert.deepEqual([state.screen, state.level, state.here, state.mode], ['level', 1, 1, 'play']);
  assert.deepEqual([state.steps, state.time, state.finished, state.eaten, state.left], [240, 0, false, 0, 1]);
  assert.equal(state.blobs.length, 1);
  assert.deepEqual([state.size, state.grounded], [1, true]);
  assert.ok(Math.abs(state.x - 3) < 1e-3 && state.x === state.blobs[0].x);
  assert.equal(state.outline.length, 24);
  assert.deepEqual(state.sound, { state: 'waiting' });
  assert.equal(state.paused, false);
  assert.equal(state.living.region, 'meadow');
});

test('the clock of the level starts with the first touch of the world', () => {
  const state = snapshotAt(0, 480, { left: false, right: true });
  assert.equal(state.time, 2);
  assert.ok(state.tilt > 0.5 && state.vx > 0);
});

test('the snapshot is plain values: it can be sent out of the page as it is', () => {
  const { game, play } = boot('?level=2&demo');
  play(3);
  const state = game.snapshot();
  assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
  assert.equal(state.mode, 'demo');
  assert.equal(state.sound.state, 'none', 'a page without audio says so');
});

test('with no blob left the snapshot still answers', () => {
  const { game, play } = boot('?level=1&demo');
  play(12);
  const state = game.snapshot();
  assert.equal(state.finished, true);
  assert.deepEqual([state.blobs.length, state.x, state.size, state.outline.length], [0, null, 0, 0]);
  assert.equal(state.stars, 3);
  assert.equal(state.counted, false);
});
