import assert from 'node:assert/strict';
import { test } from 'node:test';
import { level1 } from '../src/core/levels/level1.js';
import { createSession, startDemo, stepSession } from '../src/core/session.js';
import { readouts, showReadouts, STAR_AFTER } from '../src/ui/hud.js';
import { BOTH, fakeParts, GATHER, LEFT, NONE, placeBlob, RIGHT } from './helpers.js';

const PAGE = { screen: 'level', asking: false, bones: false };

function played(held, steps) {
  const session = createSession([level1]);
  for (let i = 0; i < steps; i++) stepSession(session, held);
  return session;
}

test('before the first tilt the clock reads zero and the world is level', () => {
  const values = readouts(played(NONE, 30), PAGE);
  assert.deepEqual(
    { mode: values.mode, time: values.time, tilt: values.tilt, bumps: values.bumps },
    { mode: 'play', time: '0.00', tilt: '0°', bumps: '0 bumps' },
  );
});

test('the time, the tilt and the held side follow the world', () => {
  const values = readouts(played(LEFT, 90), { ...PAGE, bones: true });
  assert.deepEqual(
    { time: values.time, tilt: values.tilt, degrees: values.degrees, left: values.held.left, right: values.held.right, bones: values.bones },
    { time: '0.75', tilt: '30°', degrees: -30, left: true, right: false, bones: true },
  );
});

test('the charge and the bumps are read out', () => {
  const session = played(BOTH, 30);
  assert.equal(readouts(session, PAGE).charge, '0.500');
  stepSession(session, NONE);
  assert.equal(readouts(session, PAGE).bumps, '1 bump');
});

test('demo mode and the finish are modes of the page', () => {
  const session = createSession([level1]);
  startDemo(session);
  stepSession(session, NONE);
  assert.deepEqual([readouts(session, PAGE).mode, readouts(session, PAGE).held.right], ['demo', true]);
  placeBlob(session.world, 46.5, 2.2);
  stepSession(session, NONE);
  assert.equal(readouts(session, PAGE).mode, 'finished');
});

test('the readouts are written onto the page', () => {
  const parts = fakeParts();
  showReadouts(parts, readouts(played(RIGHT, 120), { ...PAGE, bones: true }));
  assert.equal(parts.root.dataset.mode, 'play');
  assert.equal(parts.root.dataset.demo, 'false');
  assert.equal(parts.root.style['--tilt'], '30deg');
  assert.equal(parts.time.textContent, '1.00');
  assert.equal(parts.tilt.textContent, '30°');
  assert.equal(parts.finishTime.textContent, '1.00 s');
  assert.equal(parts.finishBumps.textContent, '0 bumps');
  assert.deepEqual([parts.padLeft.attributes['aria-pressed'], parts.padRight.attributes['aria-pressed']], ['false', 'true']);
  assert.deepEqual([parts.demoButton.attributes['aria-pressed'], parts.bonesButton.attributes['aria-pressed']], ['false', 'true']);
});

test('paused, less motion and a phone that can lean are states of the page', () => {
  const parts = fakeParts();
  showReadouts(parts, readouts(played(NONE, 1), { ...PAGE, paused: true, calm: true, canLean: true, leaning: true, quiet: true }));
  assert.deepEqual([parts.root.dataset.paused, parts.root.dataset.calm, parts.root.dataset.canLean], ['true', 'true', 'true']);
  const pressed = (name) => parts[`${name}Button`].attributes['aria-pressed'];
  assert.deepEqual(['pause', 'calm', 'lean', 'sound'].map(pressed), ['true', 'true', 'true', 'false']);
  showReadouts(parts, readouts(played(NONE, 1), PAGE));
  assert.deepEqual(['pause', 'calm', 'lean', 'sound'].map(pressed), ['false', 'false', 'false', 'true']);
});

test('while the phone leans the world, the pads show the thumbs and not the lean', () => {
  const values = readouts(played(RIGHT, 10), { ...PAGE, touched: GATHER });
  assert.deepEqual([values.held.right, values.held.gather], [false, true]);
});

test('the stars show one after another, in the order of the card', () => {
  assert.deepEqual(Object.keys(STAR_AFTER), ['finish', 'berries', 'par']);
  const times = Object.values(STAR_AFTER);
  assert.ok(times[0] < times[1] && times[1] < times[2]);
});
