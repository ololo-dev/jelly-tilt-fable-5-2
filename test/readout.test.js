import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatTime, mapOf, readoutOf } from '../src/app/readout.js';
import { makeSession } from '../src/app/session.js';
import { IDLE } from '../src/rules/world.js';
import { LEVEL_1, LEVEL_2 } from './helpers/drive.js';

test('times read in seconds with hundredths, and in minutes when they are long', () => {
  assert.equal(formatTime(0), '0.00');
  assert.equal(formatTime(7.5), '7.50');
  assert.equal(formatTime(11.329), '11.33');
  assert.equal(formatTime(83.2), '1:23.20');
  assert.equal(formatTime(125.049), '2:05.05');
});

test('the little map draws the level\'s own ground and flag', () => {
  const map = mapOf(LEVEL_1);
  assert.equal(map.viewBox, '-1 -9 52 10');
  assert.ok(map.ground.startsWith('M0,-8 L0,-2 L8,-2 L14,-0.5'));
  assert.ok(map.ground.endsWith('L50,1 L0,1 Z'));
  assert.ok(map.flag.startsWith('M47,-1.7'));
});

test('the map of a level with a pit and a rock shows both', () => {
  const map = mapOf(LEVEL_2);
  assert.equal(map.ground.split('Z').length - 1, 3, 'two strips of ground and one rock');
  assert.ok(map.ground.includes('M8,-4.1'), 'the roof of the tunnel');
});

test('what the HUD shows is plain values; bumps are counted in words', () => {
  const session = makeSession([LEVEL_1]);
  const readout = readoutOf(session, IDLE);
  assert.equal(readout.bumps, '0 bumps');
  assert.equal(readout.title, 'Home!');
  assert.equal(readout.next, false);
  assert.equal(readout.held, '');
  for (const value of Object.values(readout)) assert.ok(['string', 'boolean'].includes(typeof value));
});
