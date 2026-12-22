import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBoardClient } from '../src/app/boardClient.js';
import { HOUSE } from '../src/board/names.js';
import { LEVELS } from '../src/rules/levels.js';
import { fakeServer } from './helpers/fakeBoard.js';

test('the client asks the server for the tables, sends runs and fetches recordings', async () => {
  const server = fakeServer();
  const client = makeBoardClient(server.fetch);
  const tables = await client.tables(1, 'Ann & Bo');
  assert.equal(tables.level.rows[0].name, HOUSE);
  const answer = await client.send('Ann & Bo', 1, LEVELS[0].walkthrough);
  assert.deepEqual([answer.entered, answer.place], [true, 2]);
  assert.deepEqual((await client.run(1, 'Ann & Bo')).recording, LEVELS[0].walkthrough);
  assert.deepEqual(server.calls, ['GET /api/board?level=1&name=Ann%20%26%20Bo', 'POST /api/runs', 'GET /api/run?level=1&name=Ann%20%26%20Bo']);
  assert.equal((await client.tables(1, null)).level.own, null, 'without a name yet');
});

test('a run that is refused still is an answer', async () => {
  const client = makeBoardClient(fakeServer().fetch);
  assert.deepEqual(await client.send('Ann', 1, [{ step: 0, hold: 'left' }]), { entered: false, reason: 'not finished' });
});

test('a server that cannot be reached, or that only hands out files, gives null: the tables are out of reach', async () => {
  const server = fakeServer();
  server.down = true;
  const client = makeBoardClient(server.fetch);
  assert.equal(await client.tables(1, 'Ann'), null);
  assert.equal(await client.send('Ann', 1, []), null);
  const filesOnly = makeBoardClient(async () => ({ json: async () => { throw new SyntaxError('Unexpected token N'); } }));
  assert.equal(await filesOnly.tables(1, 'Ann'), null);
  assert.equal(await makeBoardClient(fakeServer().fetch).run(1, 'Nobody'), null, 'and so does what is not there');
  assert.equal(await makeBoardClient(async () => ({ json: async () => 'text' })).tables(1, ''), null);
  assert.equal(await makeBoardClient(undefined).tables(1, ''), null, 'a page with no fetch at all');
});
