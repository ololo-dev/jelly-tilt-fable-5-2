import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { makeWorld, stepWorld } from '../src/rules/world.js';
import { LAYERS, arrangementOf, listen, makeEar, mapArrangement } from '../src/sound/arrange.js';

const REST = { mass: 1, of: 5, eaten: 0, blobs: 1, air: false, lost: false, finished: false };
const layersOf = (play) => arrangementOf({ ...REST, ...play }).layers;

test('at rest the tune is its chords, its bass and its melody, played whole', () => {
  const arrangement = arrangementOf(REST);
  assert.deepEqual(arrangement.layers, ['pad', 'bass', 'lead']);
  assert.equal(arrangement.lead, 'whole');
  assert.equal(arrangement.muffled, false);
});

test('the blob grows: the beat comes in with the first berry, the second voice at half of them', () => {
  assert.ok(layersOf({ mass: 2, eaten: 1 }).includes('beat'));
  assert.ok(!layersOf({ mass: 2, eaten: 1 }).includes('counter'));
  assert.ok(layersOf({ mass: 4, eaten: 3 }).includes('counter'));
  assert.ok(!layersOf({ mass: 1, eaten: 1 }).includes('beat'), 'a blob stung back to one single has not grown');
  assert.ok(layersOf({ mass: 3, eaten: 2, of: 3 }).includes('counter'), 'in a level of three berries, two are more than half');
});

test('the last berry brings in the glints', () => {
  assert.ok(!layersOf({ mass: 5, eaten: 4 }).includes('sparkle'));
  assert.ok(layersOf({ mass: 6, eaten: 5 }).includes('sparkle'));
  assert.ok(!layersOf({ of: 0 }).includes('sparkle'), 'a level without berries has no last one');
});

test('a split bursts the melody into singles, a gather makes it whole again', () => {
  assert.equal(arrangementOf({ ...REST, mass: 3, blobs: 3 }).lead, 'singles');
  assert.equal(arrangementOf({ ...REST, mass: 3, blobs: 1 }).lead, 'whole');
});

test('a blob in the air lets the bass go; a blob lost muffles the music', () => {
  assert.ok(!layersOf({ air: true }).includes('bass'));
  assert.ok(layersOf({ air: false }).includes('bass'));
  assert.equal(arrangementOf({ ...REST, lost: true }).muffled, true);
});

test('at the flag the beat stops and every other voice plays the level out, whole and clear', () => {
  const home = arrangementOf({ ...REST, mass: 3, eaten: 2, blobs: 0, air: true, lost: true, finished: true });
  assert.deepEqual(home.layers, LAYERS.filter((layer) => layer !== 'beat'));
  assert.equal(home.lead, 'whole');
  assert.equal(home.muffled, false);
});

test('the same play gives the same arrangement by name, another play another', () => {
  assert.equal(arrangementOf(REST).name, arrangementOf({ ...REST }).name);
  const names = [REST, { ...REST, mass: 2 }, { ...REST, blobs: 2 }, { ...REST, air: true }, { ...REST, lost: true }, { ...REST, finished: true }].map((play) => arrangementOf(play).name);
  assert.equal(new Set(names).size, names.length);
});

test('the tune of the map grows with the journey: a voice more for every region reached', () => {
  assert.deepEqual(mapArrangement(1).layers, ['pad', 'bass', 'lead']);
  assert.deepEqual(mapArrangement(4).layers, ['pad', 'bass', 'lead']);
  assert.deepEqual(mapArrangement(5).layers, ['pad', 'bass', 'lead', 'counter']);
  assert.deepEqual(mapArrangement(12).layers, ['pad', 'bass', 'lead', 'counter', 'sparkle']);
});

test('the ear hears the world: the berries, the blobs, and a blob that is in the air for more than a moment', () => {
  const world = makeWorld(LEVELS[0]);
  const ear = makeEar();
  for (let i = 0; i < 240; i++) stepWorld(world, { left: false, right: false });
  const rest = listen(ear, world, [], 1 / 60);
  assert.deepEqual(rest, { mass: 1, of: 5, eaten: 0, blobs: 1, air: false, lost: false, finished: false });
  // Charge the bump and let go: the blob is thrown.
  for (let i = 0; i < 130; i++) stepWorld(world, { left: true, right: true });
  stepWorld(world, { left: false, right: false });
  let flying = 0;
  for (let i = 0; i < 240; i++) {
    for (let k = 0; k < 4; k++) stepWorld(world, { left: false, right: false });
    if (listen(ear, world, [], 1 / 60).air) flying += 1;
  }
  assert.ok(flying > 30 && flying < 150, `in the air for ${flying} of 240 pictures after a bump`);
  assert.equal(listen(ear, world, [], 1 / 60).air, false, 'and on the ground again');
});

test('a lost blob is mourned for a while, then the music clears', () => {
  const world = makeWorld(LEVELS[0]);
  const ear = makeEar();
  assert.equal(listen(ear, world, [], 0.1).lost, false);
  assert.equal(listen(ear, world, [{ type: 'lost' }], 0.1).lost, true);
  assert.equal(listen(ear, world, [], 1).lost, true);
  assert.equal(listen(ear, world, [], 2).lost, false);
});
