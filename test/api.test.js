import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { makeBoard } from '../src/board/board.js';
import { HOUSE } from '../src/board/names.js';
import { LEVELS } from '../src/rules/levels.js';
import { makeApi } from '../src/server/api.js';
import { loadJson, saveJson } from '../src/server/keep.js';

const TWO = LEVELS.slice(0, 2);
const WALK = TWO[0].walkthrough;
const servers = [];
after(() => servers.forEach((server) => server.close()));

/** A server with the leaderboard on it, keeping its tables in `file`. */
async function serving(file) {
  const board = makeBoard(TWO, loadJson(file));
  let saves = 0;
  const api = makeApi(board, () => {
    saves++;
    saveJson(file, board.kept());
  });
  const server = createServer(async (request, response) => {
    if (!(await api(request, response))) response.writeHead(200).end('the game');
  });
  await new Promise((ready) => server.listen(0, ready));
  servers.push(server);
  const at = `http://localhost:${server.address().port}`;
  const get = async (path) => {
    const response = await fetch(at + path);
    return { status: response.status, data: await response.json() };
  };
  const post = async (body) => {
    const response = await fetch(`${at}/api/runs`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
    return { status: response.status, data: await response.json() };
  };
  return { at, get, post, saves: () => saves };
}

const fileIn = (name) => join(mkdtempSync(join(tmpdir(), 'dollop-')), name);

test('the tables are asked for over HTTP: a level and the world, with the house run in them', async () => {
  const { get } = await serving(fileIn('board.json'));
  const { status, data } = await get('/api/board?level=1&name=Ann');
  assert.equal(status, 200);
  assert.deepEqual(data.level.rows, [{ place: 1, name: HOUSE, stars: 3, time: 11 }]);
  assert.equal(data.level.own, null);
  assert.equal(data.world.rows[0].name, HOUSE);
  assert.equal((await get('/api/board?level=44')).status, 404);
  assert.equal((await get('/api/board')).status, 404);
  assert.equal((await get('/api/nothing')).status, 404);
});

test('a run is sent as its recording, judged by the server and shown to whoever asks next', async () => {
  const { get, post, saves } = await serving(fileIn('board.json'));
  const sent = await post({ name: 'Ann', level: 1, recording: WALK, time: 1, stars: 3 });
  assert.equal(sent.status, 200);
  assert.deepEqual(sent.data, { entered: true, improved: true, stars: 3, time: 11, place: 2 });
  const other = await get('/api/board?level=1&name=Someone%20else');
  assert.deepEqual(other.data.level.rows.map((row) => row.name), [HOUSE, 'Ann'], 'another device sees it');
  assert.equal(saves(), 1);
  const again = await post({ name: 'Ann', level: 1, recording: WALK });
  assert.equal(again.data.improved, false);
  assert.equal(saves(), 1, 'nothing changed, nothing saved');
});

test('a made-up run is answered with the reason, and what is not a run at all is turned away', async () => {
  const { post, at } = await serving(fileIn('board.json'));
  const liar = await post({ name: 'Liar', level: 1, recording: [{ step: 0, hold: 'left' }], time: 2, stars: 3 });
  assert.deepEqual([liar.status, liar.data], [422, { entered: false, reason: 'not finished' }]);
  assert.equal((await post('{not json')).status, 400);
  assert.equal((await post(JSON.stringify({ name: 'Big', level: 1, recording: 'x'.repeat(500_000) }))).status, 413);
  assert.equal((await fetch(`${at}/api/runs`, { method: 'DELETE' })).status, 404);
  assert.equal((await fetch(`${at}/api/board?level=1`, { method: 'PUT' })).status, 404);
});

test('any entry can be fetched to be watched, with a name of any letters', async () => {
  const { get, post } = await serving(fileIn('board.json'));
  await post({ name: 'Zoë & <Bo>', level: 1, recording: WALK });
  const run = await get(`/api/run?level=1&name=${encodeURIComponent('Zoë & <Bo>')}`);
  assert.deepEqual(run.data, { level: 1, name: 'Zoë & <Bo>', stars: 3, time: 11, recording: WALK });
  assert.deepEqual((await get(`/api/run?level=2&name=${encodeURIComponent(HOUSE)}`)).data.recording, TWO[1].walkthrough);
  assert.equal((await get('/api/run?level=1&name=Nobody')).status, 404);
});

test('the tables survive a restart of the server', async () => {
  const file = fileIn('kept/board.json');
  const first = await serving(file);
  await first.post({ name: 'Ann', level: 1, recording: WALK });
  assert.ok(readFileSync(file, 'utf8').includes('"Ann"'));
  const second = await serving(file);
  const { data } = await second.get('/api/board?level=1&name=Ann');
  assert.deepEqual(data.level.own, { place: 2, name: 'Ann', stars: 3, time: 11 });
});

test('a file that is missing or broken is no tables yet; everything else is left to the game', async () => {
  const file = fileIn('board.json');
  assert.equal(loadJson(file), null);
  writeFileSync(file, '{broken');
  assert.equal(loadJson(file), null);
  const { at } = await serving(file);
  assert.equal(await (await fetch(`${at}/index.html`)).text(), 'the game');
});
