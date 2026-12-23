import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeHud } from '../src/app/hud.js';
import { formatTime } from '../src/app/readout.js';
import { makeSession } from '../src/app/session.js';
import { STEP_HZ } from '../src/rules/constants.js';
import { inputOf } from '../src/rules/walkthrough.js';
import { IDLE } from '../src/rules/world.js';
import { LEVEL_1, LEVEL_2 } from './helpers/drive.js';
import { fakeElement } from './helpers/fakePage.js';

const ROLES = [
  'root', 'time', 'levelNumber', 'levelName', 'berries', 'left', 'home', 'map', 'mapGround', 'mapFlag', 'mapBlobs',
  'charge', 'padLeft', 'padRight', 'padSplit', 'padGather', 'demo', 'finish', 'finishTitle', 'finishTime',
  'finishBerries', 'finishHome', 'finishBumps', 'finishStars', 'star0', 'star1', 'star2', 'finishPar', 'finishNote', 'next',
];

function page() {
  const el = {};
  for (const role of ROLES) el[role] = fakeElement();
  return el;
}

function run(session, entry, seconds) {
  for (let i = 0; i < seconds * STEP_HZ; i++) session.step(inputOf(entry));
}

function shown(first = 0) {
  const el = page();
  const session = makeSession([LEVEL_1, LEVEL_2], first);
  const hud = makeHud(el);
  hud.update(session, IDLE);
  return { el, session, hud };
}

test('the page is set up from the level that is open', () => {
  const { el } = shown(1);
  assert.equal(el.levelNumber.textContent, '2');
  assert.equal(el.levelName.textContent, 'Bramble Burrow');
  assert.ok(el.mapGround.attributes.d.length > 20);
  assert.equal(el.berries.textContent, '0/5');
});

test('while playing it shows the clock, the berries, the blobs and what is held', () => {
  const { el, session, hud } = shown();
  assert.equal(el.time.textContent, '0.00');
  assert.equal(el.root.dataset.mode, 'play');
  assert.equal(el.root.dataset.hint, 'tilt');
  assert.equal(el.left.textContent, '1');
  assert.equal(el.home.textContent, '0');
  assert.equal(el.finish.hidden, true);
  assert.ok(el.mapBlobs.attributes.d.startsWith('M'), 'one dot on the map');
  run(session, { hold: 'right' }, 3.5);
  hud.update(session, inputOf({ hold: 'right', gather: true }));
  assert.equal(el.time.textContent, '3.50');
  assert.equal(el.berries.textContent, '1/5');
  assert.equal(el.left.textContent, '2', 'one blob of two');
  assert.ok('data-held' in el.padRight.attributes && 'data-held' in el.padGather.attributes);
  assert.ok(!('data-held' in el.padLeft.attributes) && !('data-held' in el.padSplit.attributes));
});

test('the charge of the bump fills its meter', () => {
  const { el, session, hud } = shown();
  run(session, { hold: 'both' }, 0.25);
  hud.update(session, inputOf({ hold: 'both' }));
  assert.equal(el.charge.style.values['--charge'], '0.50');
  assert.equal(el.charge.attributes['aria-valuenow'], '50');
  assert.ok('data-on' in el.charge.attributes && !('data-full' in el.charge.attributes));
  run(session, { hold: 'both' }, 0.25);
  hud.update(session, inputOf({ hold: 'both' }));
  assert.ok('data-full' in el.charge.attributes);
});

test('the hint tells the next thing worth knowing: tilt and bump, then split, then gather', () => {
  const { el, session, hud } = shown(1);
  run(session, { hold: 'both' }, 0.5);
  run(session, { hold: 'none' }, 0.1);
  hud.update(session, IDLE);
  assert.equal(el.root.dataset.hint, 'off', 'the player has bumped');
  run(session, { hold: 'right' }, 5);
  hud.update(session, IDLE);
  assert.equal(el.root.dataset.hint, 'split', 'a grown blob at the squeeze');
  run(session, { hold: 'none', split: true }, 0.1);
  hud.update(session, IDLE);
  assert.equal(el.root.dataset.hint, 'gather', 'singles');
  assert.equal(el.left.textContent, '3');
  session.toggleDemo();
  hud.update(session, IDLE);
  assert.equal(el.root.dataset.hint, 'demo');
});

test('after the level the card shows the time, the berries out of all, and how many came home', () => {
  const { el, session, hud } = shown();
  session.toggleDemo();
  run(session, { hold: 'none' }, 13);
  hud.update(session, IDLE);
  assert.equal(el.finish.hidden, false);
  assert.equal(el.finishTime.textContent, '11.00');
  assert.equal(el.finishBerries.textContent, '5/5');
  assert.equal(el.finishHome.textContent, '6');
  assert.equal(el.finishBumps.textContent, '1 bump');
  assert.equal(el.finishTitle.textContent, 'That is the way!');
  assert.equal(el.finishPar.textContent, '15.00', 'the time stands against the par');
  assert.equal(el.finishStars.dataset.earned, '3');
  assert.equal(el.finishNote.textContent, 'Watched, not earned: play it yourself for the stars.');
  assert.equal(el.next.hidden, false, 'the next level is offered');
  assert.equal(el.left.textContent, '0');
  assert.equal(el.root.dataset.hint, 'off');
});

test('the card shows the stars one by one: finished, every berry, inside the par', () => {
  const { el, session, hud } = shown();
  hud.update(session, IDLE);
  assert.equal(el.finishStars.dataset.earned, '0');
  for (const star of [el.star0, el.star1, el.star2]) assert.equal(star.attributes['data-earned'], undefined);
  // By hand, and late: back to the wall first, then the way of the walkthrough without its berries' star... it eats them all the same.
  run(session, { hold: 'left' }, 6);
  run(session, { hold: 'right' }, 8);
  run(session, { hold: 'both' }, 0.5);
  run(session, { hold: 'right' }, 5);
  hud.update(session, IDLE);
  assert.equal(session.world.finished, true);
  assert.deepEqual([el.star0, el.star1, el.star2].map((star) => star.attributes['data-earned']), ['', '', undefined]);
  assert.equal(el.finishStars.dataset.earned, '2');
  assert.equal(el.finishNote.textContent, 'Your best run of this level.');
  const first = session.result.time;
  session.restart();
  run(session, { hold: 'left' }, 9);
  run(session, { hold: 'right' }, 8);
  run(session, { hold: 'both' }, 0.5);
  run(session, { hold: 'right' }, 5);
  hud.update(session, IDLE);
  assert.equal(el.finishNote.textContent, `Your best: ${formatTime(first)} s.`, 'a slower run is told what the best one was');
});

test('a run watched from the tables is announced as whose it is', () => {
  const { el, session, hud } = shown();
  session.watchRun(0, LEVEL_1.walkthrough, '<b>Ann</b>');
  hud.update(session, IDLE);
  assert.equal(el.root.dataset.hint, 'watch');
  run(session, { hold: 'none' }, 13);
  hud.update(session, IDLE);
  assert.equal(el.finishTitle.textContent, 'The run of <b>Ann</b>', 'as text');
  assert.equal(el.finishNote.textContent, 'A run from the tables.');
  assert.equal(el.next.hidden, true);
});

test('the page is written to only when something shown has changed', () => {
  const { el, session, hud } = shown();
  let writes = 0;
  el.time = { set textContent(value) { writes++; } };
  hud.update(session, IDLE);
  hud.update(session, IDLE);
  assert.equal(writes, 0, 'nothing changed');
  run(session, { hold: 'right' }, 0.5);
  hud.update(session, IDLE);
  hud.update(session, IDLE);
  assert.equal(writes, 1);
});
