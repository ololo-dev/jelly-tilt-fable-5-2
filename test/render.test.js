import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RING_POINTS, SPRINGS } from '../src/core/blob.js';
import { levels } from '../src/core/levels/index.js';
import { level1 } from '../src/core/levels/level1.js';
import { createWorld } from '../src/core/world.js';
import { createCamera, createView } from '../src/ui/camera.js';
import { drawConfetti } from '../src/ui/render/flag.js';
import { drawMinimap } from '../src/ui/render/minimap.js';
import { pointers } from '../src/ui/render/pointers.js';
import { chance } from '../src/ui/render/palette.js';
import { drawScene } from '../src/ui/render/scene.js';
import { BOTH, bump, fakeCanvas, flatLevel, NONE, placeBlob, RIGHT, run, SPLIT, twoBlobs } from './helpers.js';

/** The face of a blob that just rolls along; `changes` make it another. */
const face = (changes) => () => ({ kind: 'roll', gaze: { x: 0, y: 0 }, blink: false, jiggle: { x: 0, y: 0 }, ...changes });

function picture(world, look = {}) {
  const canvas = fakeCanvas();
  const view = createView(1280, 720, createCamera(world), world, look.calm);
  drawScene(canvas.ctx, view, world, { seconds: 1, bones: false, sinceFinish: null, calm: false, face: face(), ...look });
  return canvas;
}

test('the outline of the blob is drawn through every ring point', () => {
  const canvas = picture(createWorld(level1));
  assert.equal(canvas.count('bezierCurveTo'), RING_POINTS);
});

test('the level is drawn inside a frame turned by the tilt; the sky is not', () => {
  const world = createWorld(level1);
  run(world, RIGHT, 1);
  const names = picture(world).calls.map((call) => call[0]);
  assert.ok(names.indexOf('fillRect') < names.indexOf('rotate'));
  assert.ok(names.indexOf('rotate') < names.indexOf('bezierCurveTo'));
  assert.equal(names.filter((name) => name === 'save').length, names.filter((name) => name === 'restore').length);
});

test('showing the ring draws every spring and every point instead of the face', () => {
  const world = createWorld(level1);
  const plain = picture(world);
  const bare = picture(world, { bones: true });
  assert.ok(bare.count('lineTo') - plain.count('lineTo') === SPRINGS.length);
  assert.ok(bare.count('arc') > plain.count('arc'));
});

test('the charge of a bump is a ring that closes around the blob', () => {
  const world = createWorld(level1);
  const resting = picture(world).count('arc');
  run(world, BOTH, 0.3);
  assert.equal(picture(world).count('arc'), resting + 1);
  bump(world, 0.2);
  assert.equal(picture(world).count('arc'), resting);
});

test('confetti falls for a while after the flag, then stops', () => {
  const world = createWorld(level1);
  const quiet = picture(world).count('fillRect');
  assert.ok(picture(world, { sinceFinish: 0.5 }).count('fillRect') > quiet);
  assert.equal(picture(world, { sinceFinish: 60 }).count('fillRect'), quiet);
  const canvas = fakeCanvas();
  drawConfetti(canvas.ctx, { x: 100, y: 100 }, 1);
  const [, , firstY] = canvas.calls.find((call) => call[0] === 'fillRect');
  drawConfetti(canvas.ctx, { x: 100, y: 100 }, 2);
  assert.ok(canvas.calls.findLast((call) => call[0] === 'fillRect')[2] > firstY);
});

test('the island is built once for a level and reused', () => {
  const world = createWorld(level1);
  assert.equal(picture(world).count('lineTo'), picture(world).count('lineTo'));
});

test('the map shows the ground, the flag and the blob', () => {
  const canvas = fakeCanvas();
  drawMinimap(canvas.ctx, createWorld(level1), 168, 30);
  assert.equal(canvas.count('lineTo'), level1.ground[0].length + 1);
  assert.equal(canvas.count('fillRect'), 1);
  assert.equal(canvas.count('arc'), 1);
});

test('chance is repeatable and stays between 0 and 1', () => {
  for (let n = 0; n < 50; n++) {
    assert.equal(chance(n), chance(n));
    assert.ok(chance(n) >= 0 && chance(n) < 1);
  }
});

test('every blob in the level is drawn, each with its own outline and face', () => {
  const world = twoBlobs(6);
  const one = picture(createWorld(flatLevel()));
  const two = picture(world);
  assert.equal(two.count('bezierCurveTo'), 2 * RING_POINTS);
  assert.ok(two.count('arc') > one.count('arc'));
});

test('berries are drawn until they are eaten', () => {
  const world = createWorld(flatLevel({ berries: [[4.5, 2.5], [30, 2.5]] }));
  const before = picture(world).count('arc');
  run(world, RIGHT, 2);
  assert.equal(world.eaten, 1);
  assert.ok(picture(world).count('arc') < before);
});

test('a gate shows how big a blob it opens for, and is gone once open', () => {
  const gate = { x: 20, y: 2, width: 1, height: 8, opensFor: 3 };
  const world = createWorld(flatLevel({ stones: [gate] }));
  const shut = picture(world);
  world.terrain.stones[0].open = true;
  assert.ok(picture(world).count('arc') <= shut.count('arc') - 3, 'three pips less');
});

test('every level is drawn with what stands in it, on a wide screen and on a phone', () => {
  for (const level of levels) {
    const world = createWorld(level);
    const bare = picture(createWorld({ ...level, things: [], stones: [], berries: [] }));
    const canvas = picture(world);
    const more = (level.things ?? []).length + (level.stones ?? []).length + level.berries.length;
    assert.ok(canvas.calls.length > bare.calls.length + more, `level ${level.id} shows nothing of its own`);
    drawMinimap(fakeCanvas().ctx, world, 168, 30);
  }
});

test('things keep moving in the picture: wind streaks drift, a raft is where the world has it', () => {
  const world = createWorld(flatLevel({ things: [{ kind: 'wind', x: 5, y: 2, width: 3, height: 4, push: [0, 12] }] }));
  const at = (seconds) => JSON.stringify(picture(world, { seconds }).calls.filter((call) => call[0] === 'moveTo'));
  assert.notEqual(at(1), at(1.3));
});

test('a blob out of the picture is pointed to from the edge of the screen', () => {
  const world = twoBlobs(6);
  const view = createView(390, 844, createCamera(world), world);
  assert.deepEqual(pointers(view, world), []);
  placeBlob(world, 60, 2.5, world.blobs[1]);
  const [pointer, ...others] = pointers(view, world);
  assert.deepEqual(others, []);
  assert.ok(pointer.at.x > 390 - 40 && pointer.at.x < 390 && pointer.towards.x > 390);
  assert.ok(picture(world).count('closePath') > 0);
});

test('after a split the singles are in the picture or pointed to', () => {
  const world = createWorld(flatLevel());
  world.blobs[0].size = 6;
  run(world, SPLIT, 1 / 120);
  run(world, RIGHT, 3);
  assert.equal(world.blobs.length, 6);
  const camera = createCamera(world);
  const view = createView(390, 844, camera, world);
  assert.ok(pointers(view, world).length < world.blobs.length);
});

test('with less motion the level is drawn upright, with an arrow under every blob for the pull of gravity', () => {
  const world = twoBlobs(8);
  run(world, RIGHT, 1);
  const [lively, calm] = [picture(world), picture(world, { calm: true })];
  const turned = (canvas) => canvas.calls.find((call) => call[0] === 'rotate')[1];
  assert.ok(Math.abs(turned(lively)) > 0.5);
  assert.equal(Math.abs(turned(calm)), 0);
  assert.equal(calm.count('stroke') - lively.count('stroke'), 4, 'two blobs, each arrow drawn twice: dark under bright');
});

test('the arrow leans with gravity and grows with the blob', () => {
  const world = createWorld(flatLevel());
  const shaft = () => {
    const calls = picture(world, { calm: true }).calls;
    const [from, to] = calls.slice(calls.findLastIndex((call) => call[0] === 'beginPath')).filter((call) => ['moveTo', 'lineTo'].includes(call[0]));
    return { x: to[1] - from[1], y: to[2] - from[2] };
  };
  const level = shaft();
  assert.ok(Math.abs(level.x) < 1e-9 && level.y < -0.5, 'straight down while the world is level');
  run(world, RIGHT, 1);
  assert.ok(Math.abs(shaft().x / shaft().y + Math.tan(Math.PI / 6)) < 1e-6, 'thirty degrees off at full tilt');
  world.blobs[0].size = 4;
  run(world, NONE, 1);
  assert.ok(Math.hypot(shaft().x, shaft().y) > 1.9 * Math.hypot(level.x, level.y));
});

test('with less motion the clouds stand still and no confetti flies', () => {
  const world = createWorld(flatLevel());
  const sky = (look) => JSON.stringify(picture(world, look).calls.slice(0, 40));
  assert.notEqual(sky({ seconds: 1 }), sky({ seconds: 9 }));
  assert.equal(sky({ seconds: 1, calm: true }), sky({ seconds: 9, calm: true }));
  const flying = picture(world, { sinceFinish: 0.5 }).count('fillRect');
  assert.ok(flying > picture(world, { sinceFinish: 0.5, calm: true }).count('fillRect') + 20);
});

/** The drawing calls of the face alone: what comes after the outline of the body. */
function faceCalls(world, changes) {
  const calls = picture(world, { face: face(changes) }).calls;
  return calls.slice(calls.findLastIndex((call) => call[0] === 'bezierCurveTo') + 1, calls.findLastIndex((call) => call[0] === 'restore'));
}

test('every feeling has a face of its own', () => {
  const kinds = ['roll', 'doze', 'fly', 'land', 'squeezed', 'push', 'brace', 'berry', 'gather', 'sting'];
  const world = createWorld(flatLevel());
  const drawn = kinds.map((kind) => JSON.stringify(faceCalls(world, { kind })));
  assert.equal(new Set(drawn).size, kinds.length);
  assert.equal(JSON.stringify(faceCalls(world, { kind: 'look' })), drawn[0], 'looking around is the plain face, turned');
  assert.equal(JSON.stringify(faceCalls(world, { kind: 'split' })), drawn[2], 'a split startles as flying does');
});

test('the eyes follow the gaze, shut for a blink, and the face swings with its jiggle', () => {
  const world = createWorld(flatLevel());
  const plain = JSON.stringify(faceCalls(world, {}));
  for (const changes of [{ gaze: { x: 1, y: 0 } }, { gaze: { x: 0, y: -1 } }, { blink: true }, { jiggle: { x: 0.1, y: 0 } }]) {
    assert.notEqual(JSON.stringify(faceCalls(world, changes)), plain, JSON.stringify(changes));
  }
  assert.equal(JSON.stringify(faceCalls(world, { kind: 'doze', blink: true })), JSON.stringify(faceCalls(world, { kind: 'doze' })), 'eyes already shut do not blink');
});

test('the face of a grown blob is as much bigger as the blob is', () => {
  const [single, grown] = [1, 4].map((size) => {
    const world = createWorld(flatLevel());
    world.blobs[0].size = size;
    run(world, NONE, 1);
    return faceCalls(world, {}).filter((call) => call[0] === 'arc').map((call) => call[3]);
  });
  assert.equal(single.length, grown.length);
  single.forEach((radius, i) => assert.ok(Math.abs(grown[i] / radius - 2) < 0.05, 'twice as wide, twice the face'));
});
