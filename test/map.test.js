import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSession } from '../src/core/session.js';
import { bindMap, mapEntries, mapMarkup, showMap } from '../src/ui/map.js';
import { fakeElement, fakeEvent, flatLevel } from './helpers.js';

const three = ['Near', 'Middle', 'Far'].map((name, index) => flatLevel({ id: index + 1, name }));
const session = createSession(three, { 1: { stars: 2, best: 14.5 }, 2: { stars: 0, best: null } });

test('the map has every level in order, with its name, whether it is open, its stars and best time', () => {
  assert.deepEqual(mapEntries(session), [
    { index: 0, number: 1, name: 'Near', open: true, stars: 2, best: 14.5, watched: false },
    { index: 1, number: 2, name: 'Middle', open: true, stars: 0, best: null, watched: true },
    { index: 2, number: 3, name: 'Far', open: true, stars: 0, best: null, watched: false },
  ]);
  assert.deepEqual(mapEntries(createSession(three)).map((entry) => entry.open), [true, false, false]);
});

test('a tile says all of it; a closed level is a button that cannot be pressed', () => {
  const [near, middle, far] = mapMarkup(mapEntries(createSession(three, { 1: { stars: 2, best: 14.5 } }))).split('</li>');
  assert.match(near, /data-level="0" aria-label="Level 1, Near, 2 stars, 14\.50 s">/);
  assert.match(near, /data-stars="2"/);
  assert.match(middle, /Level 2, Middle, 0 stars, No time yet">/);
  assert.match(far, /Closed" disabled>/);
});

test('one star is one star', () => {
  assert.match(mapMarkup([{ index: 0, number: 1, name: 'Near', open: true, stars: 1, best: 9 }]), /1 star,/);
});

test('a level only the demo finished says so: it is open, with nothing earned yet', () => {
  const [, middle, far] = mapMarkup(mapEntries(session)).split('</li>');
  assert.match(middle, /Middle, 0 stars, Demo only">/);
  assert.match(far, /Far, 0 stars, No time yet">/);
});

test('the list on the page is rebuilt only when the map says something new', () => {
  const list = fakeElement();
  showMap(list, mapEntries(session));
  const shown = list.innerHTML;
  assert.ok(shown.includes('Middle'));
  list.innerHTML = 'left alone';
  showMap(list, mapEntries(session));
  assert.equal(list.innerHTML, 'left alone');
  showMap(list, mapEntries(createSession(three)));
  assert.notEqual(list.innerHTML, 'left alone');
});

test('pressing a tile opens its level; pressing between tiles does nothing', () => {
  const list = fakeElement();
  const opened = [];
  bindMap(list, (index) => opened.push(index));
  const press = (picked) => {
    list.closest = () => picked; // the event's target is the list itself
    list.dispatchEvent(fakeEvent('click'));
  };
  press({ dataset: { level: '2' } });
  press(null);
  assert.deepEqual(opened, [2]);
});
