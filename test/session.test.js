import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { levels } from '../src/core/levels/index.js';
import { level1 } from '../src/core/levels/level1.js';
import { createSession, goOn, openLevel, playWalkthrough, restart, result, startDemo, stepSession, stopDemo } from '../src/core/session.js';
import { first, flatLevel, LEFT, NONE, placeBlob, RIGHT, shortLevels } from './helpers.js';

const short = shortLevels(3);

function steps(session, held, count) {
  for (let i = 0; i < count; i++) stepSession(session, held);
}

/** Roll to the flag of a short level with the player's own keys. */
function finish(session) {
  steps(session, RIGHT, 600);
  assert.equal(session.world.finished, true);
}

test('the player\'s keys drive the world', () => {
  const session = createSession([level1]);
  steps(session, RIGHT, 60);
  assert.equal(session.world.lean, 1);
  assert.deepEqual(session.keys, RIGHT);
});

test('the level can be started again at any moment', () => {
  const session = createSession([level1]);
  steps(session, RIGHT, 300);
  restart(session);
  assert.equal(session.world.steps, 0);
  assert.equal(session.world.lean, 0);
  assert.ok(Math.abs(first(session.world).x - 3) < 0.02);
});

test('a closed level is not opened; the session stays where it is', () => {
  const session = createSession(short);
  assert.equal(openLevel(session, 1), false);
  assert.equal(openLevel(session, 7), false);
  assert.equal(session.level, short[0]);
});

test('finishing a level keeps its stars and time, and opens the next', () => {
  const session = createSession(short);
  finish(session);
  const { time } = result(session.world);
  assert.deepEqual(session.progress, { 1: { stars: 3, best: time } });
  assert.equal(openLevel(session, 1), true);
  assert.equal(session.level, short[1]);
  assert.equal(session.world.finished, false);
});

test('from a finished level the player goes on to the next; from the last there is nowhere to go', () => {
  const session = createSession(short, { 1: { stars: 1, best: 9 }, 2: { stars: 1, best: 9 } });
  assert.equal(goOn(session), false, 'not finished yet');
  finish(session);
  assert.equal(goOn(session), true);
  assert.equal(session.index, 1);
  openLevel(session, 2);
  finish(session);
  assert.equal(goOn(session), false);
  assert.equal(session.index, 2);
});

test('progress handed in is where the session starts from', () => {
  const session = createSession(short, { 1: { stars: 2, best: 5 } });
  assert.equal(openLevel(session, 1), true);
  assert.equal(openLevel(session, 2), false);
});

test('a slower run does not lose the stars and the time already earned', () => {
  const session = createSession(short, { 1: { stars: 3, best: 0.5 } });
  finish(session);
  assert.deepEqual(session.progress[1], { stars: 3, best: 0.5 });
});

test('demo mode starts the level again and plays the recorded tilts', () => {
  const session = createSession([level1]);
  steps(session, LEFT, 30);
  startDemo(session);
  assert.equal(session.world.steps, 0);
  steps(session, NONE, 120);
  assert.equal(session.demo, true);
  assert.deepEqual(session.keys, RIGHT);
  assert.ok(first(session.world).vx > 0.5);
});

test('the player takes the world back as it is', () => {
  const session = createSession([level1]);
  startDemo(session);
  steps(session, NONE, 120);
  stopDemo(session);
  steps(session, NONE, 60);
  assert.equal(session.demo, false);
  assert.equal(session.world.steps, 180);
  assert.equal(session.world.lean, 0);
});

test('any key from the player takes the world back too', () => {
  const session = createSession([level1]);
  startDemo(session);
  steps(session, NONE, 60);
  steps(session, LEFT, 1);
  assert.equal(session.demo, false);
  assert.deepEqual(session.keys, LEFT);
});

test('starting again leaves demo mode', () => {
  const session = createSession([level1]);
  startDemo(session);
  restart(session);
  assert.deepEqual([session.demo, session.helped], [false, false]);
});

test('a level the demo finished opens the next, but stars are for the player\'s own runs', () => {
  const session = createSession(short);
  startDemo(session);
  steps(session, NONE, 600);
  assert.equal(session.world.finished, true);
  assert.deepEqual(session.progress, { 1: { stars: 0, best: null } });
});

test('taking over from the demo halfway earns nothing either', () => {
  const session = createSession(short);
  startDemo(session);
  steps(session, NONE, 100);
  finish(session);
  assert.deepEqual(session.progress, { 1: { stars: 0, best: null } });
});

test('the demo rests on a finished level, then plays the next one, to the last', () => {
  const session = createSession(short);
  startDemo(session);
  steps(session, NONE, 600);
  assert.equal(session.index, 0, 'still showing the finished level');
  steps(session, NONE, 600);
  assert.deepEqual([session.index, session.demo], [1, true]);
  steps(session, NONE, 3000);
  assert.deepEqual([session.index, session.world.finished, session.demo], [2, true, true]);
});

test('a result carries the fields the play command prints, in their order', () => {
  const report = playWalkthrough(level1);
  assert.deepEqual(Object.keys(report), ['level', 'name', 'finished', 'time', 'bumps', 'berries', 'of', 'arrived', 'things', 'stars']);
  assert.deepEqual({ ...report, time: 0 }, { level: 1, name: 'First Hills', finished: true, time: 0, bumps: 1, berries: 5, of: 5, arrived: 6, things: [], stars: 3 });
});

test('a walkthrough that never reaches the flag is given up on', () => {
  const report = playWalkthrough({ ...level1, walkthrough: [] });
  assert.deepEqual([report.finished, report.time, report.stars], [false, 0, 0]);
});

test('a walkthrough that loses every blob starts over and is still given up on in the end', () => {
  const pit = flatLevel({ ground: [[[0, 60], [0, 2], [6, 2]], [[9, 2], [200, 2], [200, 60]]], walkthrough: [{ step: 0, tilt: 'right' }] });
  const world = createSession([pit]).world;
  placeBlob(world, 7.5, 2);
  assert.equal(playWalkthrough(pit).finished, false);
});

test('the play command prints one line of JSON for every level, the same on every run', () => {
  const play = () => execFileSync(process.execPath, ['bin/play.js'], { encoding: 'utf8' });
  const printed = play();
  assert.equal(printed, play());
  const lines = printed.trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(lines.map((line) => line.level), levels.map((level) => level.id));
  assert.deepEqual(lines[0], playWalkthrough(level1));
});
