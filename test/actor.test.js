import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVEL_1 } from './helpers/drive.js';
import { makeWorld } from '../src/rules/world.js';
import { CHEER_FACE, feedActor, landActor, makeActor, updateActor } from '../src/view/actor.js';
import { hold, restedWorld } from './helpers/drive.js';

function act(actor, world, seconds = 0.5) {
  for (let i = 0; i < seconds * 60; i++) updateActor(actor, world, world.blobs[0], 1 / 60);
  return actor.face;
}

/** A face observed over a while without the blink getting in the way. */
function calm(actor) {
  actor.blinkIn = 100;
  return actor;
}

test('at rest Dollop smiles with open eyes and a closed mouth', () => {
  const face = act(calm(makeActor()), makeWorld(LEVEL_1));
  assert.ok(Math.abs(face.eye - 1) < 0.02);
  assert.ok(face.mouth < 0.05);
  assert.ok(face.smile > 0.5);
  assert.equal(face.happy, 0);
});

test('charging the bump it braces: narrowed eyes looking up, a pressed mouth', () => {
  const world = makeWorld(LEVEL_1);
  hold(world, 'both', 0.3);
  const face = act(calm(makeActor()), world);
  assert.ok(face.eye < 0.6);
  assert.ok(face.smile < -0.5);
  assert.ok(face.gazeY < -0.5);
});

test('in the air its eyes go wide and its mouth round', () => {
  const world = makeWorld(LEVEL_1);
  hold(world, 'both', 0.5);
  hold(world, 'none', 0.3);
  const face = act(calm(makeActor()), world, 0.3);
  assert.ok(face.eye > 1.15);
  assert.ok(face.mouth > 0.8);
  assert.ok(Math.abs(face.smile) < 0.2);
});

test('rolling fast it grins and looks where it is going, leaning into the run', () => {
  const world = makeWorld(LEVEL_1);
  hold(world, 'right', 3.4);
  const face = act(calm(makeActor()), world, 0.4);
  assert.ok(face.mouth > 0.4);
  assert.ok(face.gazeX > 0.3, 'it rolls to the right of the screen and looks there');
  assert.ok(face.lean > 0.1);
});

test('a hard landing makes it wince for a moment; a soft one does not', () => {
  const world = makeWorld(LEVEL_1);
  const soft = calm(makeActor());
  landActor(soft, 1);
  assert.ok(act(soft, world, 0.1).eye > 0.9);
  const hard = calm(makeActor());
  landActor(hard, 6);
  assert.ok(act(hard, world, 0.15).eye < 0.2);
  assert.ok(act(hard, world, 0.5).eye > 0.9, 'and then it is over');
});

test('a blob that comes home leaves cheering: happy shut eyes and a wide open grin', () => {
  assert.equal(CHEER_FACE.happy, 1);
  assert.ok(CHEER_FACE.eye < 0.1);
  assert.ok(CHEER_FACE.mouth > 0.9 && CHEER_FACE.smile > 0.9);
  assert.throws(() => { CHEER_FACE.eye = 1; }, TypeError);
});

test('a berry is savoured: eyes shut and a smile, for a moment', () => {
  const world = restedWorld();
  const actor = calm(makeActor());
  feedActor(actor);
  const face = act(actor, world, 0.3);
  assert.ok(face.eye < 0.2 && face.happy === 1 && face.smile > 0.8);
  assert.ok(act(actor, world, 0.8).eye > 0.8, 'then the eyes are open again');
});

test('while gather is held the blobs look eager', () => {
  const world = restedWorld();
  hold(world, 'none', 0.1, { gather: true });
  const face = act(calm(makeActor()), world, 0.5);
  assert.ok(face.mouth > 0.2 && face.eye > 1.05);
});

test('blobs do not all blink at once: each actor has its own beat', () => {
  assert.notEqual(makeActor(1).blinkIn, makeActor(2).blinkIn);
});

test('it blinks now and then, and the blink is short', () => {
  const world = makeWorld(LEVEL_1);
  const actor = makeActor();
  let shutFrames = 0;
  let blinks = 0;
  let wasShut = false;
  for (let i = 0; i < 20 * 60; i++) {
    updateActor(actor, world, world.blobs[0], 1 / 60);
    const shut = actor.face.eye < 0.22;
    if (shut) shutFrames++;
    if (shut && !wasShut) blinks++;
    wasShut = shut;
  }
  assert.ok(blinks >= 4 && blinks <= 10, `${blinks} blinks in 20 s`);
  assert.ok(shutFrames / blinks < 8, 'each lasts a few frames');
});

test('poses are eased, never snapped', () => {
  const world = makeWorld(LEVEL_1);
  const actor = calm(makeActor());
  act(actor, world);
  hold(world, 'both', 0.2);
  updateActor(actor, world, world.blobs[0], 1 / 60);
  assert.ok(actor.face.eye > 0.6 && actor.face.eye < 1, `one frame later the eyes are at ${actor.face.eye}`);
});

test('left idle it looks around', () => {
  const world = makeWorld(LEVEL_1);
  const actor = calm(makeActor());
  const seen = new Set();
  for (let i = 0; i < 10 * 60; i++) {
    updateActor(actor, world, world.blobs[0], 1 / 60);
    seen.add(Math.sign(Math.round(actor.face.gazeX * 4)));
  }
  assert.ok(seen.has(-1) && seen.has(1));
});

test('the face stretches with the body: flattened when the blob is', () => {
  const world = makeWorld(LEVEL_1);
  const face = act(calm(makeActor()), world);
  assert.ok(face.wide > 1.01 && face.tall < 0.99);
});
