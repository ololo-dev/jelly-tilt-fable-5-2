import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBoardClient } from '../src/app/boardClient.js';
import { lineOf, makeSender, ordinal, OUT_OF_REACH } from '../src/app/sender.js';
import { makeStore } from '../src/app/store.js';
import { LEVELS } from '../src/rules/levels.js';
import { fakeServer, fakeStorage, settle } from './helpers/fakeBoard.js';

const WALK = LEVELS[0].walkthrough;
const RESULT = { level: 1, stars: 3, time: 11 };

function sending(kept = {}) {
  const server = fakeServer();
  const store = makeStore(fakeStorage(kept));
  const lines = [];
  const asked = [];
  const nameAsk = { ask: (then) => asked.push(then) };
  const sender = makeSender(makeBoardClient(server.fetch), store, nameAsk, (line) => lines.push(line));
  return { server, store, lines, asked, sender };
}

test('places are counted in words', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th']);
});

test('a finished run is sent with its recording, and the card says the place it took', async () => {
  const { sender, lines, server } = sending({ 'dollop.name': 'Ann' });
  sender.finished(RESULT, WALK);
  assert.deepEqual(lines, ['Sending your run to the tables…']);
  await settle();
  assert.equal(lines.at(-1), 'On the tables: 2nd on this level.');
  assert.deepEqual(JSON.parse(JSON.stringify(server.board.run(1, 'Ann').recording)), WALK);
  sender.finished(RESULT, WALK);
  await settle();
  assert.equal(lines.at(-1), 'Your best run stands: 2nd on this level.');
});

test('the first time there is no name: it is asked for, and the run is sent under it', async () => {
  const { sender, lines, asked, server } = sending();
  sender.finished(RESULT, WALK);
  assert.equal(asked.length, 1);
  assert.equal(server.calls.length, 0, 'nothing is sent without a name');
  asked[0]('Bo');
  await settle();
  assert.equal(lines.at(-1), 'On the tables: 2nd on this level.');
  assert.equal(server.board.run(1, 'Bo').stars, 3);
});

test('a player who gave no name is not asked again, and is told how to get on the tables', async () => {
  const { sender, lines, asked, store, server } = sending();
  sender.finished(RESULT, WALK);
  asked[0](null);
  assert.equal(lines.at(-1), 'No name, no place on the tables: your stars are kept here.');
  store.setAsked();
  sender.finished(RESULT, WALK);
  await settle();
  assert.equal(asked.length, 1);
  assert.equal(lines.at(-1), 'Give a name in the tables to enter your runs.');
  assert.equal(server.calls.length, 0);
});

test('when the server cannot be reached the card says so, and when it refuses the run it says why', async () => {
  const { sender, lines, server } = sending({ 'dollop.name': 'Ann' });
  server.down = true;
  sender.finished(RESULT, WALK);
  await settle();
  assert.equal(lines.at(-1), OUT_OF_REACH);
  assert.equal(lineOf({ entered: false, reason: 'too long' }), 'Too long a run for the tables.');
  assert.equal(lineOf({ entered: false, reason: 'not finished' }), 'The tables played this run and it did not reach the flag.');
  assert.equal(lineOf({ entered: false, reason: 'name' }), 'The tables did not take this run.');
});

test('an answer that comes after the level was started again says nothing', async () => {
  const { sender, lines } = sending({ 'dollop.name': 'Ann' });
  sender.finished(RESULT, WALK);
  sender.clear();
  await settle();
  assert.deepEqual(lines, ['Sending your run to the tables…', '']);
});
