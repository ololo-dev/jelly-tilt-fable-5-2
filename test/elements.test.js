import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BUTTONS } from '../src/app/commands.js';
import { BOARD_ELEMENTS, HUD_ELEMENTS, MAP_ELEMENTS, NAME_ELEMENTS, OVERLAYS, elementsBy } from '../src/app/elements.js';
import { fakeWindow } from './helpers/fakePage.js';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const idsOnPage = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map((found) => found[1]));

test('every element the game writes to is on the page', () => {
  for (const ids of [HUD_ELEMENTS, MAP_ELEMENTS, BOARD_ELEMENTS, NAME_ELEMENTS]) {
    for (const [role, id] of Object.entries(ids)) assert.ok(idsOnPage.has(id), `${role}: #${id}`);
  }
  for (const id of OVERLAYS) assert.ok(idsOnPage.has(id), `#${id}`);
});

test('every button that gives a command is on the page, and so are the pads, the pause and the switches of the sound', () => {
  for (const id of Object.keys(BUTTONS)) assert.ok(idsOnPage.has(id), `#${id}`);
  for (const id of ['pad-left', 'pad-right', 'pad-split', 'pad-gather', 'pause', 'paused', 'resume', 'music', 'sounds', 'motion', 'sound-note', 'sound-chip', 'world']) {
    assert.ok(idsOnPage.has(id), `#${id}`);
  }
});

test('no id is given twice on the page', () => {
  const all = [...page.matchAll(/\sid="([^"]+)"/g)].map((found) => found[1]);
  assert.equal(all.length, idsOnPage.size);
});

test('the three switches of the options are switches to a screen reader, and the pause says whether it is pressed', () => {
  for (const id of ['motion', 'music', 'sounds']) assert.match(page, new RegExp(`id="${id}"[^>]*role="switch"[^>]*aria-checked=`), id);
  assert.match(page, /id="pause"[^>]*aria-pressed="false"/);
  const options = page.slice(page.indexOf('id="options"'), page.indexOf('id="sound-chip"'));
  for (const id of ['motion', 'music', 'sounds']) assert.ok(options.includes(`id="${id}"`), `${id} is in the options panel`);
});

test('the elements of a list of roles are found by their ids', () => {
  const { document } = fakeWindow();
  const el = elementsBy(document, { root: 'map', total: 'map-total' });
  assert.deepEqual(Object.keys(el), ['root', 'total']);
  assert.equal(el.root, document.getElementById('map'));
  assert.notEqual(el.root, el.total);
});
