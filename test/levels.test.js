import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import level1 from '../src/levels/level1.js';
import level2 from '../src/levels/level2.js';
import { LEVELS, makeLevel } from '../src/rules/levels.js';
import { playRecording } from '../src/rules/play.js';
import { heightAt, isSolid } from '../src/rules/terrain.js';

test('every level is described in a file of its own, and the game reads them all in order', () => {
  const files = readdirSync(new URL('../src/levels/', import.meta.url)).filter((name) => name.endsWith('.js'));
  assert.equal(files.length, LEVELS.length);
  assert.deepEqual(LEVELS.map((level) => level.id), LEVELS.map((_, i) => i + 1));
  assert.equal(new Set(LEVELS.map((level) => level.name)).size, LEVELS.length, 'every level has a name of its own');
});

test('a level file holds its ground, its start, its flag, its berries and its walkthrough', () => {
  for (const data of [level1, level2]) {
    for (const key of ['name', 'par', 'ground', 'start', 'flag', 'berries', 'walkthrough']) assert.ok(key in data, `${data.name} has ${key}`);
    assert.ok(data.walkthrough.every((entry, i) => i === 0 || entry.step > data.walkthrough[i - 1].step), 'entries in rising order');
  }
});

test('a third level needs no new code: any description makes a level', () => {
  const level = makeLevel({
    name: 'Third',
    par: 20,
    ground: [[[0, 5], [0, 0], [10, 0]], [[14, 1], [30, 1], [30, 5]]],
    rocks: [[[4, 1.3], [8, 1.3], [8, 4], [4, 4]]],
    start: 2,
    flag: 28,
    berries: [[6, 0.5], [20, 2]],
    walkthrough: [{ step: 0, hold: 'right' }],
  }, 3);
  assert.equal(level.id, 3);
  assert.deepEqual(level.flag, { x: 28, y: 1 });
  assert.deepEqual(level.berries, [{ x: 6, y: 0.5 }, { x: 20, y: 3 }]);
  assert.equal(isSolid(level.terrain, 6, 2), true, 'inside the rock');
  assert.equal(isSolid(level.terrain, 6, 1), false, 'in the passage under it');
  assert.equal(heightAt(level.terrain, 12), -Infinity, 'a pit between the two strips');
});

const NEW = LEVELS.slice(6);

/** A level's walkthrough with some of what it does left out. */
function without(level, what) {
  const drop = {
    bumps: (entry) => ({ ...entry, hold: entry.hold === 'both' ? 'none' : entry.hold }),
    split: (entry) => ({ ...entry, split: false }),
    gather: (entry) => ({ ...entry, gather: false }),
  }[what];
  return playRecording(level, level.walkthrough.map(drop), 60);
}

test('the world has at least twelve levels, and every one has a par of its own', () => {
  assert.ok(LEVELS.length >= 12);
  for (const level of LEVELS) assert.ok(level.par > 5 && level.par < 60, `${level.name}: ${level.par}`);
});

test('no two levels share a layout: the ground of each is its own', () => {
  const grounds = LEVELS.map((level) => JSON.stringify([level.terrain.strips, level.terrain.rocks]));
  assert.equal(new Set(grounds).size, LEVELS.length);
  const things = NEW.map((level) => JSON.stringify(level.things.map((thing) => [thing.kind, thing.x])));
  assert.equal(new Set(things).size, NEW.length);
});

test('the new levels bring no new kind of thing: they combine the four that were met', () => {
  const met = new Set(LEVELS.slice(0, 6).flatMap((level) => level.kinds));
  assert.deepEqual([...met].sort(), ['gate', 'puffball', 'thorns', 'wind']);
  for (const level of NEW) {
    assert.ok(level.kinds.length >= 1 && level.kinds.every((kind) => met.has(kind)), level.name);
    assert.ok(level.things.length >= 3, `${level.name} holds several things`);
  }
});

test('the world gets harder: later levels combine more than the first ones did', () => {
  const asks = (level) => level.kinds.length + ['split', 'gather'].filter((what) => level.walkthrough.some((entry) => entry[what])).length
    + (level.walkthrough.some((entry) => entry.hold === 'both') ? 1 : 0);
  const early = LEVELS.slice(2, 6).map(asks);
  const late = NEW.map(asks);
  assert.ok(Math.min(...late) >= 3, `every new level asks for at least three things at once: ${late}`);
  assert.ok(late.reduce((a, b) => a + b) / late.length > early.reduce((a, b) => a + b) / early.length);
  assert.equal(Math.max(...LEVELS.map(asks)), asks(LEVELS.at(-1)), 'and the last one asks for the most');
});

test('the last level uses most of what the world holds: all four things, the squeeze, the split, the gather, the bump and a pit', () => {
  const last = LEVELS.at(-1);
  assert.deepEqual([...last.kinds].sort(), ['gate', 'puffball', 'thorns', 'wind']);
  assert.ok(last.terrain.rocks.length >= 1, 'a squeeze');
  assert.equal(last.terrain.strips.length, 2, 'a pit');
  for (const what of ['bumps', 'split', 'gather']) assert.equal(without(last, what).finished, false, `it cannot be finished without ${what}`);
});

test('what a new level asks for cannot be left out of its walkthrough', () => {
  const needs = { 7: ['bumps'], 8: ['split', 'gather'], 9: ['split', 'bumps'], 10: ['bumps'], 11: ['bumps', 'split', 'gather'] };
  for (const [id, whats] of Object.entries(needs)) {
    for (const what of whats) {
      const result = without(LEVELS[id - 1], what);
      assert.ok(!result.finished || result.stars < 3, `${LEVELS[id - 1].name} without ${what}: ${JSON.stringify(result)}`);
    }
  }
});
