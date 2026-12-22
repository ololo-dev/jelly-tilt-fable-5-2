import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBoardClient } from '../src/app/boardClient.js';
import { makeBoardScreen, ownMarkup, rowMarkup } from '../src/app/boardScreen.js';
import { OUT_OF_REACH } from '../src/app/sender.js';
import { makeStore } from '../src/app/store.js';
import { HOUSE } from '../src/board/names.js';
import { LEVELS } from '../src/rules/levels.js';
import { fakeServer, fakeStorage, settle } from './helpers/fakeBoard.js';
import { fakeElement } from './helpers/fakePage.js';

const TWO = LEVELS.slice(0, 2);
const WALK = TWO[0].walkthrough;
const ROLES = ['root', 'tabLevel', 'tabWorld', 'prev', 'next', 'title', 'rows', 'own', 'note', 'name', 'rename', 'close'];

function tablesOn(name = 'Ann') {
  const server = fakeServer(TWO);
  const el = Object.fromEntries(ROLES.map((role) => [role, fakeElement()]));
  el.root.hidden = true;
  const store = makeStore(fakeStorage(name ? { 'dollop.name': name } : {}));
  const watched = [];
  let renames = 0;
  const screen = makeBoardScreen(el, TWO, makeBoardClient(server.fetch), store, {
    watch: (index, run) => watched.push([index, run]),
    rename: () => { renames++; },
  });
  const rows = () => el.rows.innerHTML.split('<li').slice(1);
  return { server, el, store, screen, watched, rows, renames: () => renames };
}

test('a row shows place, name, stars and time; the name is text, never markup', () => {
  const html = rowMarkup({ place: 3, name: '<img src=x onerror=alert(1)>', stars: 2, time: 71.5 }, 'level', 'Ann');
  assert.ok(html.includes('<span class="row-place">3</span>'));
  assert.ok(html.includes('<span class="row-name">&lt;img src=x onerror=alert(1)&gt;</span>'));
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('data-stars="2"') && html.includes('<span class="row-time">1:11.50</span>'));
  assert.ok(html.includes('data-watch="&lt;img src=x onerror=alert(1)&gt;"'), 'even inside the button that watches it');
  assert.ok(!html.includes('data-own'));
});

test('the tables open at a level: the ten best runs, fetched from the server', async () => {
  const { screen, el, rows, server } = tablesOn();
  server.board.submit({ name: 'Bo', level: 1, recording: WALK });
  assert.equal(screen.isOpen(), false);
  const opened = screen.open(0);
  assert.equal(screen.isOpen(), true);
  assert.equal(el.note.textContent, 'Fetching the tables…');
  await opened;
  assert.equal(el.title.textContent, '1 · Morning Meadow');
  assert.equal(rows().length, 2);
  assert.ok(rows()[0].includes(`>${HOUSE}<`) && rows()[0].includes('>11.00<') && rows()[0].includes('data-stars="3"'));
  assert.ok(rows()[1].includes('>Bo<') && rows()[1].includes('<span class="row-place">2</span>'));
  assert.equal(el.note.textContent, '');
  assert.equal(el.root.dataset.tab, 'level');
  assert.equal(el.tabLevel.attributes['aria-selected'], 'true');
  assert.equal(el.name.textContent, 'Ann');
  assert.equal(el.rename.textContent, 'Change');
});

test('the player\'s own row is marked', async () => {
  const { screen, rows, server } = tablesOn('Ann');
  server.board.submit({ name: 'Ann', level: 1, recording: WALK });
  await screen.open(0);
  assert.deepEqual(rows().map((row) => row.includes('data-own')), [false, true]);
});

test('a player outside the ten sees their own place under the table', async () => {
  const { screen, rows, el, server } = tablesOn('Ann');
  const slow = [{ step: 0, hold: 'left' }, { step: 1200, hold: 'right' }, { step: 4200, hold: 'both' }, { step: 4320, hold: 'right' }];
  for (let i = 1; i <= 10; i++) server.board.submit({ name: `P${i}`, level: 1, recording: WALK });
  server.board.submit({ name: 'Ann', level: 1, recording: slow });
  await screen.open(0);
  assert.equal(rows().length, 10);
  assert.ok(!el.rows.innerHTML.includes('>Ann<'));
  assert.ok(el.own.innerHTML.includes('<span class="row-place">12</span>') && el.own.innerHTML.includes('>Ann<') && el.own.innerHTML.includes('data-own'));
  assert.equal(ownMarkup({ rows: [], own: { place: 3, name: 'Ann', stars: 1, time: 9 } }, 'level', 'Ann'), '', 'inside the ten there is nothing to add');
  assert.equal(ownMarkup({ rows: [], own: null }, 'level', 'Ann'), '');
});

test('the table of the world shows the ten best names with their stars and total time', async () => {
  const { screen, el, rows, server } = tablesOn('Ann');
  server.board.submit({ name: 'Ann', level: 1, recording: WALK });
  await screen.open(1);
  el.tabWorld.fire('click');
  await settle();
  assert.equal(el.title.textContent, 'The whole world');
  assert.equal(el.root.dataset.tab, 'world');
  assert.equal(el.tabWorld.attributes['aria-selected'], 'true');
  assert.ok(rows()[0].includes(`>${HOUSE}<`) && rows()[0].includes('<span class="row-total"><i></i>6</span>') && rows()[0].includes('>31.73<') && rows()[0].includes('2 lv'));
  assert.ok(rows()[1].includes('>Ann<') && rows()[1].includes('data-own') && rows()[1].includes('<i></i>3</span>'));
  assert.ok(!el.rows.innerHTML.includes('data-watch'), 'a name of the world is not one run to watch');
  el.tabLevel.fire('click');
  await settle();
  assert.equal(el.title.textContent, '2 · Bramble Burrow');
});

test('the arrows step through the levels, round and round', async () => {
  const { screen, el } = tablesOn();
  await screen.open(0);
  el.next.fire('click');
  await settle();
  assert.equal(el.title.textContent, '2 · Bramble Burrow');
  el.next.fire('click');
  await settle();
  assert.equal(el.title.textContent, '1 · Morning Meadow');
  el.prev.fire('click');
  await settle();
  assert.equal(el.title.textContent, '2 · Bramble Burrow');
});

test('a run finished on another device shows up without reloading: an open table is fetched again every few seconds', async () => {
  const { screen, rows, server } = tablesOn();
  await screen.open(0);
  screen.tick(100);
  await settle();
  assert.equal(rows().length, 1);
  server.board.submit({ name: 'Phone', level: 1, recording: WALK });
  screen.tick(101);
  await settle();
  assert.equal(rows().length, 1, 'not with every picture');
  screen.tick(104.5);
  await settle();
  assert.equal(rows().length, 2);
  assert.ok(rows()[1].includes('>Phone<'));
  const calls = server.calls.length;
  screen.close();
  screen.tick(200);
  assert.equal(server.calls.length, calls, 'a closed table asks for nothing');
});

test('any entry can be picked to be watched: its recording is fetched and handed on', async () => {
  const { screen, el, watched, server } = tablesOn();
  server.board.submit({ name: 'Zoë <3', level: 1, recording: WALK });
  await screen.open(0);
  el.rows.fire('click', { target: { closest: () => null } });
  el.rows.fire('click', { target: { closest: () => ({ dataset: { watch: 'Zoë <3' } }) } });
  await settle();
  assert.equal(watched.length, 1);
  assert.equal(watched[0][0], 0);
  assert.deepEqual([watched[0][1].name, watched[0][1].recording], ['Zoë <3', WALK]);
  el.rows.fire('click', { target: { closest: () => ({ dataset: { watch: HOUSE } }) } });
  await settle();
  assert.equal(watched[1][1].name, HOUSE, 'the house run too');
  el.rows.fire('click', { target: { closest: () => ({ dataset: { watch: 'Gone' } }) } });
  await settle();
  assert.equal(watched.length, 2);
  assert.equal(el.note.textContent, 'That run is out of reach.');
});

test('when the server cannot be reached the page says that the tables are out of reach', async () => {
  const { screen, el, rows, server } = tablesOn();
  server.down = true;
  await screen.open(0);
  assert.equal(el.note.textContent, OUT_OF_REACH);
  assert.equal(rows().length, 0);
  server.down = false;
  await screen.refresh();
  assert.equal(el.note.textContent, '');
  assert.equal(rows().length, 1);
});

test('the tables say who the player is, and offer to change it', async () => {
  const { screen, el, renames, store } = tablesOn(null);
  await screen.open(0);
  assert.equal(el.name.textContent, 'nobody yet');
  assert.equal(el.rename.textContent, 'Give a name');
  el.rename.fire('click');
  assert.equal(renames(), 1);
  store.setName('Di');
  await screen.refresh();
  assert.equal(el.name.textContent, 'Di');
  el.close.fire('click');
  assert.equal(screen.isOpen(), false);
});

test('an answer for a table that has been left is dropped', async () => {
  const { screen, el } = tablesOn();
  const first = screen.open(0);
  el.next.fire('click');
  await first;
  await settle();
  assert.equal(el.title.textContent, '2 · Bramble Burrow');
  assert.ok(el.rows.innerHTML.includes('>20.73<'), 'the rows are those of the level shown');
});
