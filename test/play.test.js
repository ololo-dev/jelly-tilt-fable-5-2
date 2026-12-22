import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { LEVELS, makeLevel } from '../src/rules/levels.js';
import { GIVE_UP_AFTER, playRecording, playWalkthrough, resultOf } from '../src/rules/play.js';
import { makeWorld } from '../src/rules/world.js';
import level2 from '../src/levels/level2.js';

const results = LEVELS.map((level) => playWalkthrough(level));

test('the walkthrough of every level takes its blobs home', () => {
  for (const result of results) {
    assert.equal(result.finished, true, `level ${result.level}`);
    assert.ok(result.arrived >= 1 && result.time > 3 && result.time < 60);
  }
});

test('on level 1 the walkthrough eats all five berries and six singles come home', () => {
  const { level, finished, time, bumps, berries, of, arrived, things } = results[0];
  assert.deepEqual({ level, finished, time, bumps, berries, of, arrived, things }, { level: 1, finished: true, time: 11, bumps: 1, berries: 5, of: 5, arrived: 6, things: [] });
});

test('on level 2 the walkthrough eats five berries, bumps the wall and the pit, and six come home', () => {
  const { level, finished, time, bumps, berries, of, arrived, things } = results[1];
  assert.deepEqual({ level, finished, bumps, berries, of, arrived, things }, { level: 2, finished: true, bumps: 2, berries: 5, of: 5, arrived: 6, things: [] });
  assert.ok(time > 15 && time < 30);
});

test('the walkthrough of level 2 records a split and a gather next to its tilts and bumps', () => {
  assert.ok(level2.walkthrough.some((entry) => entry.split));
  assert.ok(level2.walkthrough.some((entry) => entry.gather));
  assert.ok(level2.walkthrough.some((entry) => entry.hold === 'both'));
});

test('played again a level gives the very same result', () => {
  assert.deepEqual(LEVELS.map((level) => playWalkthrough(level)), results);
});

test('a walkthrough that never gets there gives up and says so', () => {
  const idle = makeLevel({ ...level2, walkthrough: [] }, 2);
  const result = playWalkthrough(idle);
  assert.equal(result.finished, false);
  assert.equal(result.arrived, 0);
  assert.equal(result.berries, 0);
});

test('the play command prints one line of JSON for each level, the same on every run', () => {
  const command = fileURLToPath(new URL('../bin/play.js', import.meta.url));
  const first = execFileSync(process.execPath, [command], { encoding: 'utf8' });
  const second = execFileSync(process.execPath, [command], { encoding: 'utf8' });
  assert.equal(first, second);
  const lines = first.trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(lines, results);
  for (const line of lines) {
    assert.deepEqual(Object.keys(line), ['level', 'name', 'finished', 'time', 'bumps', 'berries', 'of', 'arrived', 'things', 'stars']);
    assert.ok(Array.isArray(line.things));
    assert.equal(line.stars, 3);
  }
  assert.deepEqual(lines.map((line) => line.name), LEVELS.map((level) => level.name));
  assert.ok(lines.length >= 12);
});

test('any recording of a level is played the way its walkthrough is, and earns what it gives', () => {
  const level = LEVELS[0];
  assert.deepEqual(playRecording(level, level.walkthrough), results[0]);
  const slow = playRecording(level, [{ step: 0, hold: 'left' }, { step: 1200, hold: 'right' }, { step: 4200, hold: 'both' }, { step: 4320, hold: 'right' }]);
  assert.deepEqual([slow.finished, slow.stars, slow.berries], [true, 2, 5]);
  assert.ok(slow.time > level.par);
  const nowhere = playRecording(level, [{ step: 0, hold: 'left' }], 20);
  assert.deepEqual([nowhere.finished, nowhere.stars, nowhere.time], [false, 0, 20]);
  assert.equal(GIVE_UP_AFTER, 180);
});

test('the result of a world can be read at any moment', () => {
  const result = resultOf(makeWorld(LEVELS[2]));
  assert.deepEqual(result, { level: 3, name: 'Puffball Hollow', finished: false, time: 0, bumps: 0, berries: 0, of: 5, arrived: 0, things: ['puffball'], stars: 0 });
});
