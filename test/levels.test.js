import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { levels } from '../src/core/levels/index.js';
import { playWalkthrough } from '../src/core/session.js';
import { kindsIn } from '../src/core/things/index.js';
import { createWorld } from '../src/core/world.js';
import { holding, run } from './helpers.js';

const reports = levels.map(playWalkthrough);

test('every level is a file of its own, and they are played in the order of their numbers', () => {
  const files = readdirSync(new URL('../src/core/levels/', import.meta.url)).filter((name) => name.startsWith('level'));
  assert.equal(files.length, levels.length);
  assert.deepEqual(levels.map((level) => level.id), levels.map((_, index) => index + 1));
});

test('every level describes itself: name, ground, start, flag, par, berries, walkthrough', () => {
  for (const level of levels) {
    for (const field of ['name', 'ground', 'startX', 'flagX', 'par', 'berries', 'walkthrough']) {
      assert.ok(level[field] !== undefined, `level ${level.id} has no ${field}`);
    }
  }
  assert.equal(new Set(levels.map((level) => level.name)).size, levels.length, 'no two levels share a name');
  assert.equal(new Set(levels.map((level) => JSON.stringify(level.ground))).size, levels.length, 'nor a layout');
});

test('the first two levels have no new thing; levels 3 to 6 bring in one kind each', () => {
  assert.deepEqual(levels.slice(0, 6).map(kindsIn), [[], [], ['bouncer'], ['wind'], ['thorns'], ['platform']]);
});

test('level 2 has at least five berries, a squeeze, a ledge, a pit and a gate that needs a gathered blob', () => {
  const [, level] = levels;
  assert.ok(level.berries.length >= 5);
  assert.equal(level.ground.length, 2, 'two lines of ground with a pit between');
  assert.ok(level.stones.some((stone) => stone.opensFor >= 3));
});

test('the walkthrough of every level reaches the flag, with every berry, inside the par time', () => {
  for (const report of reports) {
    assert.equal(report.finished, true, `level ${report.level} is not finished`);
    assert.equal(report.berries, report.of, `level ${report.level} leaves berries`);
    assert.equal(report.stars, 3, `level ${report.level} takes ${report.time} s`);
    assert.ok(report.arrived >= 1);
  }
});

/** What the walkthrough of a level does: the kinds of event recorded in it. */
function recorded(level) {
  return new Set(level.walkthrough.flatMap((event) => Object.keys(event)).filter((key) => key !== 'step'));
}

test('the walkthrough of level 2 splits, gathers and bumps', () => {
  assert.deepEqual([...recorded(levels[1])].sort(), ['bump', 'gather', 'split', 'tilt']);
});

test('the world has twelve levels; the six new ones combine the things of levels 3 to 6', () => {
  assert.ok(levels.length >= 12);
  const met = new Set(levels.slice(2, 6).flatMap(kindsIn));
  for (const level of levels.slice(6)) {
    assert.ok(kindsIn(level).length > 0 && kindsIn(level).every((kind) => met.has(kind)), `level ${level.id} has a kind not met before`);
  }
  assert.ok(levels.slice(6).filter((level) => kindsIn(level).length >= 2).length >= 4, 'most of them have more than one kind');
});

test('the last level uses all four things, and its walkthrough splits, gathers and bumps', () => {
  const last = levels.at(-1);
  assert.deepEqual(kindsIn(last).sort(), ['bouncer', 'platform', 'thorns', 'wind']);
  assert.deepEqual([...recorded(last)].sort(), ['bump', 'gather', 'split', 'tilt']);
  assert.ok(last.ground.length === 2 && last.stones.some((stone) => !stone.opensFor), 'a pit and a squeeze');
});

test('later levels ask for more: every level from the seventh needs a bump or a split', () => {
  for (const level of levels.slice(6)) {
    const does = recorded(level);
    assert.ok(does.has('bump') || does.has('split'), `level ${level.id} is only tilted through`);
  }
});

test('every level has a par of its own that its walkthrough beats, with room to spare for a player', () => {
  for (const [index, report] of reports.entries()) {
    const { par } = levels[index];
    assert.ok(report.time < par && par < report.time * 1.6, `level ${report.level}: ${report.time} s against a par of ${par}`);
  }
});

test('no level is finished by holding one key', () => {
  for (const level of levels) {
    for (const [key, seconds] of [['right', 40], ['left', 6], ['split', 2], ['gather', 2]]) {
      const world = createWorld(level);
      run(world, holding(key), seconds);
      assert.equal(world.finished, false, `level ${level.id} is finished by holding ${key}`);
    }
  }
});
