import assert from 'node:assert/strict';
import { test } from 'node:test';
import { judge, MAX_ENTRIES, MAX_STEPS, readRecording } from '../src/board/judge.js';
import { HOUSE } from '../src/board/names.js';
import { LEVELS } from '../src/rules/levels.js';
import { playWalkthrough } from '../src/rules/play.js';

const WALK = LEVELS[0].walkthrough;
const sent = (over = {}) => ({ name: 'Ann', level: 1, recording: WALK, ...over });

test('a run is played under the rules, and what the recording gives is what is entered', () => {
  const result = playWalkthrough(LEVELS[0]);
  assert.deepEqual(judge(LEVELS, sent()), { level: 1, name: 'Ann', stars: result.stars, time: result.time, recording: WALK });
});

test('what a run claims counts for nothing: the time and the stars are the recording\'s own', () => {
  const slow = [{ step: 0, hold: 'left' }, { step: 1200, hold: 'right' }, { step: 4200, hold: 'both' }, { step: 4320, hold: 'right' }];
  const run = judge(LEVELS, sent({ recording: slow, time: 1.5, stars: 3, finished: true }));
  assert.equal(run.stars, 2, 'it took too long for the par, whatever it says');
  assert.ok(run.time > LEVELS[0].par);
});

test('a recording that does not reach the flag enters nothing', () => {
  assert.deepEqual(judge(LEVELS, sent({ recording: [{ step: 0, hold: 'left' }], time: 9, stars: 3 })), { refused: 'not finished' });
  assert.deepEqual(judge(LEVELS, sent({ recording: [] })), { refused: 'not finished' });
});

test('a recording longer than a level could ever take is not played at all', () => {
  assert.equal(MAX_STEPS, 180 * 240);
  const started = process.hrtime.bigint();
  assert.deepEqual(judge(LEVELS, sent({ recording: [{ step: 0, hold: 'right' }, { step: MAX_STEPS + 1, hold: 'left' }] })), { refused: 'too long' });
  assert.ok(Number(process.hrtime.bigint() - started) < 50e6, 'refused at once: nothing was played');
  assert.ok('recording' in readRecording([{ step: MAX_STEPS, hold: 'none' }]));
});

test('what is not a recording is refused: wrong shape, wrong holds, steps out of order, too many entries', () => {
  const bad = [
    null, 'right', { 0: { step: 0, hold: 'right' } }, [null], [{ step: 0 }], [{ step: -1, hold: 'right' }], [{ step: 0.5, hold: 'right' }],
    [{ step: 0, hold: 'up' }], [{ step: 5, hold: 'right' }, { step: 5, hold: 'left' }], [{ step: 9, hold: 'right' }, { step: 2, hold: 'left' }],
    Array.from({ length: MAX_ENTRIES + 1 }, (_, step) => ({ step, hold: 'none' })),
  ];
  for (const recording of bad) assert.deepEqual(judge(LEVELS, sent({ recording })), { refused: 'recording' }, JSON.stringify(recording)?.slice(0, 60));
});

test('a recording is read as tilts, bumps, splits and gathers at their steps, and nothing else', () => {
  const { recording } = readRecording([{ step: 0, hold: 'right', split: true, gather: 'yes', extra: '<script>' }, { step: 3, hold: 'both', gather: true }]);
  assert.deepEqual(recording, [{ step: 0, hold: 'right', split: true }, { step: 3, hold: 'both', gather: true }]);
});

test('a run needs a name the tables take, a level there is, and may not use the name of the house', () => {
  assert.deepEqual(judge(LEVELS, sent({ name: '' })), { refused: 'name' });
  assert.deepEqual(judge(LEVELS, sent({ name: 'thirteen char' })), { refused: 'name' });
  assert.deepEqual(judge(LEVELS, sent({ name: undefined })), { refused: 'name' });
  assert.deepEqual(judge(LEVELS, sent({ name: HOUSE })), { refused: 'house' });
  for (const level of [0, 13, '1', null, 1.5]) assert.deepEqual(judge(LEVELS, sent({ level })), { refused: 'level' });
  for (const nothing of [null, undefined, 'run', 7]) assert.deepEqual(judge(LEVELS, nothing), { refused: 'level' });
  assert.equal(judge(LEVELS, sent({ name: '  <i>Bo</i> ' })).name, '<i>Bo</i>', 'kept letter for letter');
});
