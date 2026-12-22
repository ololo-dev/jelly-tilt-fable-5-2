import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeSession } from '../src/app/session.js';
import { STEP_HZ } from '../src/rules/constants.js';
import { playRecording } from '../src/rules/play.js';
import { emptyProgress, markPassed } from '../src/rules/progress.js';
import { inputOf } from '../src/rules/walkthrough.js';
import { centreOf, LEVEL_1, LEVEL_2 } from './helpers/drive.js';

const LEVELS = [LEVEL_1, LEVEL_2];
const IDLE = inputOf({ hold: 'none' });

function run(session, hands, seconds) {
  for (let i = 0; i < seconds * STEP_HZ; i++) session.step(hands);
}

const xOf = (session) => centreOf(session.world.blobs[0]).x;

test('in play the player\'s hands hold the world', () => {
  const session = makeSession(LEVELS);
  assert.equal(session.mode, 'play');
  run(session, inputOf({ hold: 'right' }), 1);
  assert.ok(session.world.tilt > 0.5);
  assert.ok(xOf(session) > 3.3);
});

test('the level starts again at any moment', () => {
  const session = makeSession(LEVELS);
  run(session, inputOf({ hold: 'right' }), 2);
  session.restart();
  assert.equal(session.world.steps, 0);
  assert.ok(Math.abs(xOf(session) - 3) < 1e-6);
  assert.equal(session.mode, 'play');
});

test('demo mode plays the open level\'s walkthrough from the start to the flag, hands off', () => {
  const session = makeSession(LEVELS);
  run(session, inputOf({ hold: 'right' }), 1);
  session.toggleDemo();
  assert.equal(session.mode, 'demo');
  assert.equal(session.world.steps, 0, 'from the start');
  run(session, IDLE, 13);
  assert.equal(session.world.finished, true);
  assert.equal(session.world.arrived, 6);
});

test('the player takes the world back by holding anything, and carries on from there', () => {
  const session = makeSession(LEVELS);
  session.toggleDemo();
  run(session, IDLE, 2);
  const x = xOf(session);
  session.step(inputOf({ hold: 'left' }));
  assert.equal(session.mode, 'play');
  assert.ok(Math.abs(xOf(session) - x) < 0.1, 'from where the demo had got to');
  session.toggleDemo();
  session.step(inputOf({ hold: 'none', gather: true }));
  assert.equal(session.mode, 'play', 'split and gather take it back too');
});

test('turning the demo off with its own key also hands the world back', () => {
  const session = makeSession(LEVELS);
  session.toggleDemo();
  run(session, IDLE, 1);
  const steps = session.world.steps;
  session.toggleDemo();
  assert.equal(session.mode, 'play');
  assert.equal(session.world.steps, steps);
});

test('restarting during the demo plays the demo again', () => {
  const session = makeSession(LEVELS);
  session.toggleDemo();
  run(session, IDLE, 3);
  session.restart();
  assert.equal(session.mode, 'demo');
  run(session, IDLE, 13);
  assert.equal(session.world.finished, true);
});

test('the second level opens when the first is finished, not before', () => {
  const session = makeSession(LEVELS);
  assert.equal(session.opened, 1);
  assert.equal(session.hasNext(), false);
  assert.equal(session.goTo(1), false, 'still shut');
  session.toggleDemo();
  run(session, IDLE, 13);
  assert.equal(session.opened, 2);
  assert.equal(session.hasNext(), true);
  assert.equal(session.goTo(1), true);
  assert.equal(session.level, LEVEL_2);
  assert.equal(session.world.level, LEVEL_2);
  assert.equal(session.world.steps, 0);
  assert.equal(session.mode, 'demo', 'the demo goes on with the level that is open');
});

test('the demo of the second level splits, gathers and brings six home', () => {
  const session = makeSession(LEVELS, 1, markPassed(emptyProgress(), 1));
  assert.equal(session.opened, 2);
  session.toggleDemo();
  let most = 0;
  for (let i = 0; i < 25 * STEP_HZ && !session.world.finished; i++) {
    session.step(IDLE);
    most = Math.max(most, session.world.blobs.length);
  }
  assert.equal(most, 3, 'three singles at once');
  assert.equal(session.world.finished, true);
  assert.equal(session.world.arrived, 6);
  assert.equal(session.hasNext(), false, 'it is the last level');
  assert.equal(session.goTo(2), false);
  assert.equal(session.goTo(0), true, 'an opened level can be gone back to');
});

/* ---------- runs, recordings and progress ---------- */

/** Plays level 1 by hand the way its walkthrough does: right, a bump at the ledge, right. */
function playLevelOne(session, bumpAt = 1645) {
  for (let step = 0; !session.world.finished && step < 20 * STEP_HZ; step++) {
    const hold = step >= bumpAt && step < bumpAt + 120 ? 'both' : 'right';
    session.step(inputOf({ hold }));
  }
}

test('a run by hand that reaches the flag earns its stars, is kept as the best, and opens the next level', () => {
  const session = makeSession(LEVELS);
  assert.equal(session.result, null);
  playLevelOne(session);
  const { result } = session;
  assert.deepEqual([result.finished, result.stars, result.counted], [true, 3, true]);
  assert.deepEqual(result.earned, { finished: true, berries: true, par: true, count: 3 });
  assert.deepEqual(session.progress.levels[1], { stars: 3, time: result.time });
  assert.equal(session.opened, 2);
});

test('a slower run does not replace a better one', () => {
  const session = makeSession(LEVELS);
  playLevelOne(session);
  const best = session.progress.levels[1];
  session.restart();
  playLevelOne(session, 2400);
  assert.ok(session.result.time > best.time + 1, 'it waited at the ledge');
  assert.deepEqual(session.progress.levels[1], best);
});

test('a level finished in demo mode is passed, and earns nothing', () => {
  const session = makeSession(LEVELS);
  session.toggleDemo();
  run(session, IDLE, 13);
  assert.equal(session.result.counted, false);
  assert.deepEqual(session.progress.levels[1], { stars: 0, time: null });
  assert.equal(session.opened, 2);
});

test('a run taken over from the demo half way is not the player\'s own', () => {
  const session = makeSession(LEVELS);
  session.toggleDemo();
  run(session, IDLE, 5);
  playLevelOne(session, 400);
  assert.equal(session.world.finished, true);
  assert.equal(session.result.counted, false);
  session.restart();
  playLevelOne(session);
  assert.equal(session.result.counted, true, 'started again by hand, it is');
});

test('what the player holds is recorded, each change at its step, and the recording plays the same run', () => {
  const session = makeSession(LEVELS);
  playLevelOne(session);
  assert.deepEqual(session.recording, [{ step: 0, hold: 'right' }, { step: 1645, hold: 'both' }, { step: 1765, hold: 'right' }]);
  const replayed = playRecording(LEVEL_1, session.recording);
  const { earned, counted, ...result } = session.result;
  assert.deepEqual(replayed, result);
  assert.equal(earned.count, replayed.stars);
  assert.equal(counted, true);
});

test('split and gather are recorded next to the tilts, and nothing is recorded once the level is finished', () => {
  const session = makeSession(LEVELS, 1);
  run(session, inputOf({ hold: 'right' }), 0.5);
  run(session, inputOf({ hold: 'right', split: true }), 0.1);
  run(session, inputOf({ hold: 'none', gather: true }), 0.1);
  assert.deepEqual(session.recording, [
    { step: 0, hold: 'right' }, { step: 120, hold: 'right', split: true }, { step: 144, hold: 'none', gather: true },
  ]);
  const one = makeSession(LEVELS);
  playLevelOne(one);
  const length = one.recording.length;
  run(one, inputOf({ hold: 'left' }), 0.5);
  assert.equal(one.recording.length, length);
});

test('when the level starts over the recording starts over with it, and still plays the same run', () => {
  const session = makeSession(LEVELS, 1);
  // Level 2 held right with a bump: off the wall, into the pit... the level starts over at some point.
  const plan = (step) => inputOf({ hold: step % 2000 > 1800 ? 'both' : 'right', split: step % 3000 === 1300 });
  let startedOver = false;
  for (let i = 0; i < 80 * STEP_HZ && !startedOver; i++) {
    session.step(plan(i));
    startedOver = session.world.events.some((event) => event.type === 'startover');
  }
  assert.equal(startedOver, true);
  assert.equal(session.world.steps, 0);
  assert.deepEqual(session.recording, []);
  for (let i = 0; i < 3 * STEP_HZ; i++) session.step(inputOf({ hold: 'right' }));
  assert.deepEqual(session.recording, [{ step: 0, hold: 'right' }]);
  const replay = makeSession(LEVELS, 1);
  replay.watch(session.recording);
  for (let i = 0; i < 3 * STEP_HZ; i++) replay.step(IDLE);
  assert.deepEqual(centreOf(replay.world.blobs[0]), centreOf(session.world.blobs[0]));
});

test('any recording of the level can be watched the way the walkthrough is', () => {
  const session = makeSession(LEVELS);
  session.watch([{ step: 0, hold: 'left' }]);
  assert.equal(session.mode, 'demo');
  run(session, IDLE, 2);
  assert.ok(xOf(session) < 2.5, 'the recording rolled it left');
  session.toggleDemo();
  assert.equal(session.mode, 'play');
  session.toggleDemo();
  run(session, IDLE, 2);
  assert.ok(xOf(session) > 3.5, 'demo mode itself plays the walkthrough');
});

test('the address may open any level; the map only those that have been reached', () => {
  const session = makeSession([LEVEL_1, LEVEL_2, LEVEL_1]);
  assert.equal(session.goTo(2), false);
  session.open(2);
  assert.equal(session.index, 2);
  assert.equal(session.goTo(-1), false);
});

/* ---------- watching a run from the tables ---------- */

test('a run from the tables is watched in its level from the start to the flag, and changes nothing of the player\'s', () => {
  const session = makeSession(LEVELS);
  run(session, inputOf({ hold: 'right' }), 1);
  session.watchRun(1, LEVEL_2.walkthrough, 'Granny Pip');
  assert.deepEqual([session.mode, session.index, session.guest.name, session.world.steps], ['demo', 1, 'Granny Pip', 0]);
  assert.equal(session.opened, 1, 'watching opens nothing');
  for (let i = 0; i < 25 * STEP_HZ && !session.world.finished; i++) session.step(IDLE);
  assert.equal(session.world.finished, true);
  assert.deepEqual([session.result.stars, session.result.counted], [3, false]);
  assert.deepEqual(session.progress, emptyProgress());
  assert.equal(session.opened, 1);
  assert.equal(session.hasNext(), false, 'there is no going on from somebody else\'s run');
});

test('the world is not taken over from a run that is watched, and the demo key leaves it alone', () => {
  const session = makeSession(LEVELS);
  session.watchRun(0, [{ step: 0, hold: 'right' }], 'Ann');
  run(session, inputOf({ hold: 'left' }), 2);
  assert.equal(session.mode, 'demo');
  assert.ok(xOf(session) > 3.5, 'the recording is what moved it');
  session.toggleDemo();
  assert.equal(session.mode, 'demo');
  session.restart();
  assert.deepEqual([session.world.steps, session.guest.name, session.mode], [0, 'Ann', 'demo'], 'again plays it again');
});

test('leaving a watched run brings the player back to the level they were at', () => {
  const session = makeSession(LEVELS);
  session.leaveRun();
  assert.equal(session.index, 0, 'nothing to leave');
  session.watchRun(1, LEVEL_2.walkthrough, 'Ann');
  session.watchRun(1, LEVEL_2.walkthrough, 'Bo');
  session.leaveRun();
  assert.deepEqual([session.index, session.guest, session.mode], [0, null, 'play']);
  assert.equal(session.opened, 1);
  session.watchRun(1, LEVEL_2.walkthrough, 'Ann');
  session.pick(0);
  assert.equal(session.guest, null, 'picking a level from the map leaves it too');
});
