import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { heightAt } from '../src/rules/terrain.js';
import { makeWorld } from '../src/rules/world.js';
import { startleCreatures } from '../src/view/creatures.js';
import { BARE_1, moveTo } from './helpers/drive.js';
import { live, one, settle, worldAt } from './helpers/settled.js';

const FAR = 45;

test('a flier keeps out of the rock beside its home', () => {
  const walled = settle(LEVELS[4]).filter((creature) => creature.kind === 'flit' && creature.airRoom[1] < 2);
  assert.ok(walled.length >= 1, 'a flit of Prickle Lane lives beside the rock');
  const [flit] = walled;
  const world = makeWorld(LEVELS[4]);
  moveTo(world.blobs[0], flit.x - 1.5, heightAt(LEVELS[4].terrain, flit.x - 1.5) + 0.5);
  live([flit], world, 3);
  assert.ok(flit.hide > 0.9 && flit.air.x <= flit.airRoom[1] - 0.3, `it flies ${flit.air.x} to the right, with ${flit.airRoom[1]} of open air`);
  for (const level of LEVELS) {
    for (const creature of settle(level)) assert.ok(creature.airRoom[0] <= 0 && creature.airRoom[1] >= 0 && creature.headroom > 0.3);
  }
});

test('tuck hides when a blob comes near and comes out again after it has gone', () => {
  const tuck = one('tuck');
  live([tuck], worldAt(FAR), 2);
  assert.ok(tuck.hide < 0.05);
  live([tuck], worldAt(tuck.x - 1.5), 1);
  assert.ok(tuck.hide > 0.95, 'down under its leaf');
  live([tuck], worldAt(FAR), 0.5);
  assert.ok(tuck.hide > 0.9, 'it stays wary for a moment');
  live([tuck], worldAt(FAR), 4);
  assert.ok(tuck.hide < 0.05, 'and comes out again');
  assert.equal(tuck.x, tuck.home, 'it never leaves its burrow');
});

test('flit takes off and keeps to the far side of a blob, and comes back to its perch', () => {
  for (const side of [-1, 1]) {
    const flit = one('flit');
    live([flit], worldAt(flit.x + side * 1.5), 2);
    assert.ok(flit.hide > 0.95 && flit.air.y > 1.5, 'off the ground');
    assert.equal(Math.sign(flit.air.x), -side, 'away from the blob');
    assert.equal(flit.facing, -side);
    live([flit], worldAt(FAR), 6);
    assert.ok(flit.hide < 0.05 && Math.abs(flit.air.x) < 0.1 && flit.air.y < 0.1, 'back on its perch');
  }
});

test('gawp watches the nearest blob and shuffles after it, not too close and not out of its patch', () => {
  const gawp = one('gawp');
  const world = worldAt(gawp.x + 5);
  live([gawp], world, 3);
  assert.ok(gawp.look.x > 0.9, 'its eye is on the blob');
  assert.equal(gawp.facing, 1);
  assert.ok(gawp.x > gawp.home + 1.5 && gawp.x <= gawp.range[1], `it has shuffled to ${gawp.x}`);
  assert.ok(world.blobs[0].x[0] - gawp.x > 1.2, 'but keeps its distance');
  assert.ok(gawp.walked > 1.5);
  live([gawp], worldAt(gawp.home - 2.5), 5);
  assert.ok(gawp.look.x < -0.9 && gawp.facing === -1 && gawp.x < gawp.home, 'and turns when the blob is on its other side');
  const before = gawp.x;
  live([gawp], worldAt(gawp.x), 2);
  assert.ok(Math.abs(gawp.x - before) < 0.05 && gawp.hide === 0, 'a blob right on it does not make it hide or run');
});

test('gawp looks up at a blob in the air', () => {
  const gawp = one('gawp');
  const world = worldAt(gawp.x + 1);
  moveTo(world.blobs[0], gawp.x + 1, heightAt(BARE_1.terrain, gawp.x) + 4);
  live([gawp], world, 1);
  assert.ok(gawp.look.y > 0.8);
});

test('dawdle carries on: a blob beside it, on it or far away makes no difference to where it crawls', () => {
  const paths = [FAR, 20.5, 19].map((blobX) => {
    const dawdle = one('dawdle');
    live([dawdle], worldAt(blobX), 8);
    return [dawdle.x, dawdle.hide, dawdle.walked];
  });
  assert.deepEqual(paths[1], paths[0]);
  assert.deepEqual(paths[2], paths[0]);
  assert.ok(paths[0][2] > 0.8, `it crawled ${paths[0][2]} m`);
  assert.equal(paths[0][1], 0, 'and never drew its head in');
});

test('dawdle carries on on a tilted world too, only slower', () => {
  const level = one('dawdle');
  const leaning = one('dawdle');
  live([level], worldAt(FAR), 8);
  live([leaning], worldAt(FAR, { tilt: 0.52 }), 8);
  assert.ok(leaning.walked > 0.3 && leaning.walked < level.walked);
  assert.ok(leaning.hide < 0.05, 'its head stays out');
});

test('every creature slides downhill and holds on when the world tilts, and comes back when it is level', () => {
  const creatures = ['tuck', 'flit', 'gawp', 'dawdle'].map((kind) => one(kind));
  live(creatures, worldAt(FAR, { tilt: 0.52 }), 2);
  for (const creature of creatures) {
    assert.ok(creature.slide > 0.05, `${creature.kind} slides to the low side`);
    assert.ok(creature.cling > 0.95, `${creature.kind} holds on`);
  }
  const slides = Object.fromEntries(creatures.map((creature) => [creature.kind, creature.slide]));
  assert.ok(slides.gawp > slides.dawdle && slides.dawdle > slides.flit && slides.flit > slides.tuck, 'the tall one slides furthest');
  live(creatures, worldAt(FAR, { tilt: -0.52 }), 2);
  for (const creature of creatures) assert.ok(creature.slide < -0.05);
  live(creatures, worldAt(FAR), 3);
  for (const creature of creatures) assert.ok(Math.abs(creature.slide) < 0.01 && creature.cling < 0.01);
});

test('a bump throws the ones that stand, sends the flier up and the crawler into its house; all are startled', () => {
  const creatures = ['tuck', 'flit', 'gawp', 'dawdle'].map((kind) => one(kind));
  const [tuck, flit, gawp, dawdle] = creatures;
  const world = worldAt(FAR);
  live(creatures, world, 1);
  startleCreatures(creatures, 1);
  live(creatures, world, 0.15);
  assert.ok(tuck.lift > 0.1 && gawp.lift > 0.1 && dawdle.lift > 0.02, 'thrown off the ground');
  assert.equal(flit.lift, 0);
  assert.ok(flit.hide > 0.5 && flit.air.y > 0.2, 'the flier takes off by itself');
  assert.ok(dawdle.hide > 0.5, 'the crawler draws its head in');
  for (const creature of creatures) assert.ok(creature.startle > 0.5);
  live(creatures, world, 5);
  for (const creature of creatures) assert.deepEqual([creature.lift, creature.startle], [0, 0], `${creature.kind} is down and calm again`);
  assert.ok(flit.hide < 0.05 && dawdle.hide < 0.05);
  const soft = one('gawp');
  const hard = one('gawp');
  startleCreatures([soft], 0.3);
  startleCreatures([hard], 1);
  assert.ok(hard.liftSpeed > soft.liftSpeed, 'a harder bump throws higher');
});

test('with less motion nobody moves, whatever comes by', () => {
  const creatures = ['tuck', 'flit', 'gawp', 'dawdle'].map((kind) => one(kind));
  const before = JSON.stringify(creatures);
  live(creatures, worldAt(20.5, { tilt: 0.52 }), 3, true);
  assert.equal(JSON.stringify(creatures), before);
});
