import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { STEP_HZ } from '../src/rules/constants.js';
import { LEVELS, makeLevel } from '../src/rules/levels.js';
import { playWalkthrough } from '../src/rules/play.js';
import { actThings, KINDS, kindsIn, placeThings } from '../src/rules/things.js';
import { inputAt, inputOf } from '../src/rules/walkthrough.js';
import { makeWorld, stepWorld } from '../src/rules/world.js';
import { bottomOf, centreOf, flatWith, hold, worldWith } from './helpers/drive.js';

const dataOf = async (id) => (await import(`../src/levels/level${id}.js`)).default;
const eventsOf = (world, input, seconds) => {
  const events = [];
  for (let i = 0; i < seconds * STEP_HZ; i++) {
    stepWorld(world, typeof input === 'function' ? input(world.steps) : input);
    events.push(...world.events.map((event) => ({ ...event, step: world.steps })));
  }
  return events;
};

test('there are four kinds of thing, each a module of rules of its own', () => {
  assert.deepEqual(Object.keys(KINDS).sort(), ['gate', 'puffball', 'thorns', 'wind']);
  const files = readdirSync(new URL('../src/rules/things/', import.meta.url)).map((name) => name.replace('.js', ''));
  assert.deepEqual(files.sort(), Object.keys(KINDS).sort());
  for (const kind of Object.values(KINDS)) assert.equal(typeof kind.place, 'function');
});

test('a thing is placed from its entry in the level file: its kind, its place, its own numbers', () => {
  const world = makeWorld(flatWith([
    { kind: 'puffball', x: 12, width: 3, lift: 2 },
    { kind: 'wind', x: 20, width: 4, height: 6, blow: [0, 18] },
    { kind: 'thorns', x: 30, width: 2 },
    { kind: 'gate', x: 44, height: 3, plate: 40, needs: 2 },
  ]));
  assert.deepEqual(world.things.map((thing) => thing.kind), ['puffball', 'wind', 'thorns', 'gate']);
  assert.deepEqual(world.things.map((thing) => thing.x), [12, 20, 30, 44]);
  assert.equal(world.things[0].width, 3);
  assert.equal(world.things[3].needs, 2);
});

test('one more thing of a kind is one more entry in the file, and no code', () => {
  const one = flatWith([{ kind: 'puffball', x: 10 }]);
  const two = flatWith([{ kind: 'puffball', x: 10 }, { kind: 'puffball', x: 20 }]);
  assert.equal(placeThings(makeWorld(two)).length, placeThings(makeWorld(one)).length + 1);
  const world = worldWith(two, [[19.5, 1]]);
  assert.ok(hold(world, 'none', 2).some((event) => event.type === 'bounce'), 'and the second one works');
});

test('the kinds of a level are named once each, in the order they come', () => {
  assert.deepEqual(kindsIn([{ kind: 'wind' }, { kind: 'gate' }, { kind: 'wind' }]), ['wind', 'gate']);
  assert.deepEqual(kindsIn([]), []);
});

test('every thing acts on every blob, at its own moment of the step', () => {
  const world = worldWith(flatWith([{ kind: 'wind', x: 10, width: 6, height: 6, blow: [0, 18] }]), [[9, 1], [11, 1]]);
  actThings(world, 'after');
  const before = world.blobs.map((blob) => blob.vy[0]);
  actThings(world, 'before');
  world.blobs.forEach((blob, i) => assert.ok(blob.vy[0] > before[i], 'the wind pushed both'));
});

test('levels 1 and 2 have no new thing; levels 3 to 6 bring in one kind each', () => {
  assert.deepEqual(LEVELS.slice(0, 6).map((level) => level.kinds), [[], [], ['puffball'], ['wind'], ['thorns'], ['gate']]);
});

test('levels 3 to 6 are places of their own: a name, a layout, berries, a flag and a walkthrough', () => {
  const four = LEVELS.slice(2, 6);
  assert.equal(new Set(four.map((level) => level.name)).size, 4);
  assert.equal(new Set(four.map((level) => JSON.stringify(level.terrain.strips))).size, 4);
  for (const level of four) {
    assert.ok(level.berries.length >= 3 && level.walkthrough.length > 3);
    const result = playWalkthrough(level);
    assert.equal(result.finished, true, level.name);
    assert.equal(result.berries, result.of, `${level.name}: the walkthrough eats every berry`);
    assert.deepEqual(result.things, level.kinds);
  }
});

test('levels 3 and 4 cannot be finished without their thing: taken out, the walkthrough goes nowhere', async () => {
  for (const id of [3, 4]) {
    const bare = makeLevel({ ...await dataOf(id), things: [] }, id);
    assert.equal(playWalkthrough(bare, 40).finished, false, `level ${id} without its things`);
  }
});

test('level 5 cannot be finished without getting past its thorns: no jump, no split, no flag', async () => {
  const data = await dataOf(5);
  const noJumps = makeLevel({ ...data, walkthrough: data.walkthrough.map((entry) => ({ ...entry, hold: entry.hold === 'both' ? 'right' : entry.hold })) }, 5);
  assert.equal(playWalkthrough(noJumps, 40).finished, false);
  const noSplit = makeLevel({ ...data, walkthrough: data.walkthrough.filter((entry) => !entry.split) }, 5);
  const world = makeWorld(noSplit);
  const events = eventsOf(world, (step) => inputAt(noSplit.walkthrough, step), 14);
  assert.ok(events.some((event) => event.type === 'sting'), 'unsplit, the blob is stung under the low roof');
});

test('level 6 cannot be finished without opening its gates: by weight, and at the last by gathering', async () => {
  const data = await dataOf(6);
  const noBump = makeLevel({ ...data, walkthrough: [{ step: 0, hold: 'right' }] }, 6);
  const stuck = makeWorld(noBump);
  eventsOf(stuck, inputOf({ hold: 'right' }), 30);
  assert.deepEqual(stuck.things.map((gate) => gate.opened), [true, false, false], 'two berries short at the second gate');
  const noGather = makeLevel({ ...data, walkthrough: data.walkthrough.filter((entry) => !entry.gather) }, 6);
  const world = makeWorld(noGather);
  eventsOf(world, (step) => inputAt(noGather.walkthrough, step), 40);
  assert.equal(world.finished, false);
  assert.deepEqual(world.things.map((gate) => gate.opened), [true, true, false], 'singles do not weigh enough together');
});

test('the first meeting is safe and plain: held right from the start, each thing shows what it does', () => {
  const firstOf = (id, type) => {
    const world = makeWorld(LEVELS[id - 1]);
    const events = eventsOf(world, inputOf({ hold: 'right' }), 6);
    return { world, events, first: events.find((event) => event.type === type) };
  };
  const puff = firstOf(3, 'bounce');
  assert.ok(puff.first && puff.first.step < 3.5 * STEP_HZ, 'the blob falls on the first puffball by itself');
  assert.equal(puff.world.blobs.length, 1);
  const gate = firstOf(6, 'open');
  assert.ok(gate.first && gate.first.step < 3 * STEP_HZ, 'the first plate lies in the path and asks for one');
  const thorn = firstOf(5, 'sting');
  assert.ok(thorn.first.size >= 1, 'the blob that meets the first thorns has a single to spare');
  const before = thorn.events.slice(0, thorn.events.indexOf(thorn.first)).map((event) => event.type);
  assert.deepEqual(before, ['eat'], 'a berry it could not miss came first');
  const world = makeWorld(LEVELS[3]);
  let highest = 0;
  for (let i = 0; i < 4.2 * STEP_HZ; i++) {
    stepWorld(world, inputOf({ hold: 'right' }));
    highest = Math.max(highest, bottomOf(world.blobs[0]) - 2);
  }
  assert.ok(highest > 1.5, `the first draught lifts the blob ${highest.toFixed(2)} m off plain ground`);
  assert.ok(centreOf(world.blobs[0]).x > 12, 'and sets it down on the far side');
});

test('no level can be finished by holding one key', () => {
  const HELD = [{ hold: 'left' }, { hold: 'right' }, { hold: 'both' }, { hold: 'none', split: true }, { hold: 'none', gather: true }];
  for (const level of LEVELS) {
    for (const held of HELD) {
      const world = makeWorld(level);
      for (let i = 0; i < 45 * STEP_HZ && !world.finished; i++) stepWorld(world, inputOf(held));
      assert.equal(world.finished, false, `${level.name} held ${JSON.stringify(held)}`);
    }
  }
});
