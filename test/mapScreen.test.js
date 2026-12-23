import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeText, makeMapScreen, placeMarkup, starsMarkup, stateOf } from '../src/app/mapScreen.js';
import { LEVELS } from '../src/rules/levels.js';
import { fakeElement } from './helpers/fakePage.js';

const PROGRESS = { levels: { 1: { stars: 3, time: 11.2 }, 2: { stars: 1, time: 71.5 }, 3: { stars: 0, time: null } } };

function mapOn(progress, here, opened, width = 1280, height = 720) {
  const el = { root: fakeElement(), scenery: fakeElement(), places: fakeElement(), total: fakeElement() };
  const picked = [];
  const map = makeMapScreen(el, LEVELS, (index) => picked.push(index));
  map.show(progress, here, opened, width, height);
  return { el, picked, map, places: el.places.innerHTML.split('<li').slice(1) };
}

test('text is shown letter for letter, never as markup', () => {
  assert.equal(escapeText('<b onclick="x">Tom & \'Jam\'</b>'), '&lt;b onclick=&quot;x&quot;&gt;Tom &amp; &#39;Jam&#39;&lt;/b&gt;');
  assert.equal(escapeText(12), '12');
});

test('a level stands on the map as closed, open, passed or done', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((index) => stateOf(index, PROGRESS, 4)), ['done', 'done', 'passed', 'open', 'closed']);
});

test('the map shows every level in order with its name, its stars and its best time', () => {
  const { places, el } = mapOn(PROGRESS, 3, 4);
  assert.equal(places.length, 12);
  assert.ok(places[0].includes('data-state="done"') && places[0].includes('data-stars="3"') && places[0].includes('>11.20<'));
  assert.ok(places[1].includes('data-stars="1"') && places[1].includes('>1:11.50<'));
  assert.ok(places[0].includes('Level 1, Morning Meadow, in Morning Meadows: finished, 3 of 3 stars, best time 11.20 seconds'));
  assert.ok(places[4].includes('Level 5, Prickle Lane, in Amber Thicket: closed') && places[11].includes('in Frosted Heights'));
  assert.ok(places[2].includes('data-state="passed"') && places[2].includes('open, watched in demo mode'));
  assert.ok(places[3].includes('data-state="open"') && !places[3].includes(' disabled'));
  LEVELS.forEach((level, i) => assert.ok(places[i].includes(`>${level.name}<`) && places[i].includes(`<b class="place-number">${level.id}</b>`)));
  assert.equal(el.total.textContent, '4/36');
});

test('a closed level looks out of reach and cannot be pressed', () => {
  const { places } = mapOn(PROGRESS, 3, 4);
  for (const place of places.slice(4)) {
    assert.ok(place.includes('data-state="closed"') && place.includes(' disabled'));
    assert.ok(place.includes(': closed"'));
    assert.ok(place.includes('<span class="place-time"></span>'));
  }
});

test('the map shows where the player is now: on one level, and only one', () => {
  const { places } = mapOn(PROGRESS, 3, 4);
  assert.deepEqual(places.map((place) => place.includes('data-here')), LEVELS.map((_, i) => i === 3));
  assert.ok(places[3].includes('class="place-here"'));
  assert.equal(mapOn(PROGRESS, 3, 4).el.places.innerHTML.split('place-here').length - 1, 1);
});

test('the path is travelled as far as the last open level; the part not reached lies under mist', () => {
  const { el } = mapOn(PROGRESS, 3, 4);
  const svg = el.scenery.innerHTML;
  assert.equal(svg.split('class="map-path"').length - 1, 11);
  assert.equal(svg.split('data-travelled').length - 1, 3);
  assert.equal(svg.split('class="map-mist"').length - 1, 1);
  assert.equal(svg.split('class="map-sign"').length - 1, 3, 'a signpost for each region');
  assert.ok(svg.indexOf('class="map-sign"') > svg.indexOf('class="map-mist"'), 'out of the mist: all three can be read from the start');
  assert.equal(el.scenery.attributes.viewBox, '0 0 1280 720');
  const all = { levels: Object.fromEntries(LEVELS.map((level) => [level.id, { stars: 3, time: 20 }])) };
  const whole = mapOn(all, 11, 12).el.scenery.innerHTML;
  assert.equal(whole.split('data-travelled').length - 1, 11);
  assert.ok(!whole.includes('class="map-mist"'), 'a world travelled to its end has no mist');
});

test('the places stand where the layout puts them, and their size follows the screen', () => {
  const wide = mapOn(PROGRESS, 0, 4);
  const narrow = mapOn(PROGRESS, 0, 4, 375, 667);
  assert.equal(wide.el.root.style.values['--token'], '84.0px');
  assert.equal(narrow.el.root.style.values['--token'], '58.9px');
  assert.equal(narrow.el.root.style.values['--cell'], '118.3px');
  assert.notEqual(wide.places[5].match(/left:[\d.]+px/)[0], narrow.places[5].match(/left:[\d.]+px/)[0]);
});

test('a tap on an open level picks it; a tap elsewhere or on a closed level picks nothing', () => {
  const { el, picked } = mapOn(PROGRESS, 3, 4);
  const tap = (button) => el.places.fire('click', { target: { closest: () => button } });
  tap(null);
  tap({ disabled: true, dataset: { level: '9' } });
  assert.deepEqual(picked, []);
  tap({ disabled: false, dataset: { level: '2' } });
  assert.deepEqual(picked, [1]);
});

test('the arrow keys walk along the path from one open level to the next', () => {
  const { el } = mapOn(PROGRESS, 3, 4);
  const focused = [];
  const open = [0, 1, 2].map((i) => ({ focus: () => focused.push(i) }));
  el.places.querySelectorAll = () => open;
  const press = (key, target) => el.places.fire('keydown', { key, target });
  assert.equal(press('ArrowRight', open[0]).prevented, true);
  press('ArrowUp', open[1]);
  press('ArrowLeft', open[2]);
  press('ArrowDown', open[1]);
  assert.deepEqual(focused, [1, 2, 1, 0]);
  assert.equal(press('ArrowRight', open[2]).prevented, false, 'the path ends there');
  assert.equal(press('KeyX', open[1]).prevented, false);
  assert.deepEqual(focused, [1, 2, 1, 0]);
});

test('the place where the player is takes the focus, so Enter starts it', () => {
  const el = { root: fakeElement(), scenery: fakeElement(), places: fakeElement(), total: fakeElement() };
  let focused = 0;
  el.places.querySelector = (selector) => (selector === '[data-here]' ? { focus: () => { focused++; } } : null);
  makeMapScreen(el, LEVELS, () => {}).show(PROGRESS, 0, 4, 800, 600);
  assert.equal(focused, 1);
});

test('the markup of a place and of a row of stars', () => {
  assert.equal(starsMarkup(2), '<span class="stars-row" data-stars="2" aria-hidden="true"><i></i><i></i><i></i></span>');
  const html = placeMarkup(LEVELS[11], { x: 10.04, y: 20 }, 'open', undefined, false, true);
  assert.ok(html.startsWith('<li style="left:10.0px;top:20.0px"><button class="place"'));
  assert.ok(html.includes('data-stars="0"') && !html.includes('data-here'));
});
