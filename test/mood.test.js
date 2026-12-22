import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STEP_RATE } from '../src/core/constants.js';
import { level2 } from '../src/core/levels/level2.js';
import { createWorld } from '../src/core/world.js';
import { createMoods, faceOf, feel } from '../src/ui/mood.js';
import { BOTH, flatLevel, GATHER, NONE, placeBlob, RIGHT, SPLIT, watch } from './helpers.js';

const FRAME = 2; // steps to a picture

/** A world with its moods and a clock, played a picture at a time as the page does. */
function alive(level = flatLevel()) {
  const life = { world: createWorld(level), moods: createMoods(), seconds: 0, seen: [] };
  life.play = (held, seconds) => {
    for (let frame = 0; frame < (seconds * STEP_RATE) / FRAME; frame++) {
      const events = watch(life.world, held, FRAME / STEP_RATE);
      life.seconds += FRAME / STEP_RATE;
      feel(life.moods, life.world, events, life.seconds);
      life.seen.push(...life.faces().map((face) => face.kind));
    }
    return life.faces();
  };
  life.faces = () => life.world.blobs.map((blob) => faceOf(life.moods, blob, life.world, life.seconds));
  life.kinds = () => life.faces().map((face) => face.kind);
  return life;
}

test('a blob that rolls looks the way it is going', () => {
  const life = alive();
  const [face] = life.play(RIGHT, 2);
  assert.equal(face.kind, 'roll');
  assert.ok(face.gaze.x > 0.5);
});

test('in the air its eyes go wide; a hard landing screws them shut, then it is itself again', () => {
  const life = alive();
  placeBlob(life.world, 3, 8);
  life.play(NONE, 0.5);
  assert.deepEqual(life.kinds(), ['fly']);
  assert.ok(life.faces()[0].gaze.y < -0.5, 'it looks where it falls');
  life.play(NONE, 0.8);
  assert.ok(life.seen.includes('land'));
  life.play(NONE, 1);
  assert.deepEqual(life.kinds(), ['roll']);
});

test('a soft landing is no shock', () => {
  const life = alive();
  placeBlob(life.world, 3, 2.7);
  life.play(NONE, 1.5);
  assert.ok(!life.seen.includes('land'));
});

test('it sees a berry coming and opens wide when it eats it', () => {
  const life = alive(flatLevel({ berries: [[6, 2.5]] }));
  const [face] = life.play(NONE, 0.2);
  assert.ok(face.gaze.x > 0.9, 'the berry is to its right');
  life.play(RIGHT, 2.5);
  assert.ok(life.seen.includes('berry'));
  assert.equal(life.world.eaten, 1);
});

test('a berry too far off is not looked at', () => {
  const life = alive(flatLevel({ berries: [[20, 2.5]] }));
  assert.ok(Math.abs(life.play(NONE, 0.2)[0].gaze.x) < 0.01);
});

test('left alone it looks around, and after a while it dozes off', () => {
  const life = alive();
  life.play(NONE, 4.5);
  assert.deepEqual(life.kinds(), ['look']);
  const looks = new Set();
  for (let i = 0; i < 20; i++) looks.add(Math.sign(Math.round(life.play(NONE, 0.2)[0].gaze.x * 4)));
  assert.ok(looks.has(-1) && looks.has(1), 'to both sides');
  life.play(NONE, 8);
  assert.deepEqual(life.kinds(), ['doze']);
  assert.ok(life.faces()[0].gaze.y < 0);
  life.play(RIGHT, 1);
  assert.deepEqual(life.kinds(), ['roll'], 'a tilt wakes it');
});

const WALL = { stones: [{ x: 9, y: 2, width: 1, height: 5 }] };

test('squeezed in a pile against a wall, it shows it', () => {
  const life = alive(flatLevel(WALL));
  life.world.blobs[0].size = 5;
  life.play(NONE, 1);
  life.play(SPLIT, 0.05);
  life.play(RIGHT, 5);
  assert.ok(life.seen.includes('squeezed'));
});

test('stopped at the squeeze with the world still tilted, it strains at the stone', () => {
  const life = alive({ ...level2, berries: [] });
  life.world.blobs[0].size = 3;
  const [face] = life.play(RIGHT, 9);
  assert.deepEqual([face.kind, face.gaze.x], ['push', 1]);
  life.play(NONE, 1);
  assert.notEqual(life.kinds()[0], 'push');
});

test('it braces while a bump is charged', () => {
  const life = alive();
  life.play(BOTH, 0.4);
  assert.deepEqual(life.kinds(), ['brace']);
});

test('a split startles every single, a gather pleases the one that grew', () => {
  const life = alive(flatLevel({ berries: [[3, 2.5], [3.1, 2.5], [3.2, 2.5]] }));
  life.play(NONE, 1.5);
  life.play(SPLIT, 0.1);
  life.play(NONE, 0.2);
  assert.equal(life.world.blobs.length, 4);
  assert.ok(life.kinds().includes('split'));
  life.play(NONE, 1.5);
  life.seen.length = 0;
  life.play({ ...GATHER, left: true }, 5);
  assert.ok(life.seen.includes('gather'));
});

test('singles do not all react as one', () => {
  const life = alive(flatLevel({ berries: [[3, 2.5], [3.1, 2.5], [3.2, 2.5], [3.3, 2.5]] }));
  life.play(NONE, 1.5);
  life.play(SPLIT, 2 / STEP_RATE);
  const startled = [];
  for (let i = 0; i < 12; i++) startled.push(life.play(NONE, 2 / STEP_RATE).filter((face) => face.kind === 'split').length);
  assert.ok(new Set(startled).size > 2, `they take fright one after another: ${startled}`);
  life.play(NONE, 6);
  const blinks = [];
  for (let i = 0; i < 300; i++) blinks.push(life.play(NONE, 2 / STEP_RATE).map((face) => Number(face.blink)).join(''));
  assert.ok(blinks.some((blink) => blink.includes('1') && blink.includes('0')), 'nor do they blink together');
  assert.equal(new Set(life.faces().map((face) => face.nth)).size, 5);
});

test('the face is jelly too: a sudden stop swings it forward, and it settles back', () => {
  const life = alive(flatLevel(WALL));
  let most = 0;
  for (let i = 0; i < 240; i++) most = Math.max(most, life.play(RIGHT, 2 / STEP_RATE)[0].jiggle.x);
  assert.ok(most > 0.02, `swung ${most}`);
  assert.ok(most <= 0.12, 'but it stays inside the body');
  const [face] = life.play(NONE, 4);
  assert.ok(Math.abs(face.jiggle.x) < 0.005 && Math.abs(face.jiggle.y) < 0.005);
});
