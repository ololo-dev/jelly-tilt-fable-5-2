import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makePause } from '../src/app/pause.js';
import { fakeWindow } from './helpers/fakePage.js';

function setup() {
  const { document } = fakeWindow();
  const heard = [];
  const pause = makePause(document, (waiting) => heard.push(waiting));
  return { document, heard, pause, button: document.getElementById('pause'), card: document.getElementById('paused') };
}

test('at the start nothing waits, and the page says so', () => {
  const { pause, button, card, document, heard } = setup();
  assert.equal(pause.on, false);
  assert.equal(button.attributes['aria-pressed'], 'false');
  assert.equal(card.hidden, true);
  assert.equal(document.body.dataset.paused, 'false');
  assert.deepEqual(heard, []);
});

test('the pause is held by hand until the same key or button ends it', () => {
  const { pause, button, card, document, heard } = setup();
  pause.toggle();
  assert.deepEqual([pause.on, pause.byHand], [true, true]);
  assert.equal(button.attributes['aria-pressed'], 'true');
  assert.equal(card.hidden, false, 'the page says that it waits');
  assert.equal(document.body.dataset.paused, 'true');
  pause.toggle();
  assert.deepEqual([pause.on, pause.byHand], [false, false]);
  assert.equal(card.hidden, true);
  assert.deepEqual(heard, [true, false]);
});

test('a hidden page waits, and goes on by itself when it is seen again', () => {
  const { pause, card, heard } = setup();
  pause.hide(true);
  assert.deepEqual([pause.on, pause.byHand], [true, false]);
  assert.equal(card.hidden, true, 'nobody is there to read that it waits');
  pause.hide(false);
  assert.equal(pause.on, false);
  assert.deepEqual(heard, [true, false]);
});

test('a page hidden while paused by hand stays paused when it is seen again', () => {
  const { pause, heard } = setup();
  pause.toggle();
  pause.hide(true);
  pause.hide(false);
  assert.deepEqual([pause.on, pause.byHand], [true, true]);
  assert.deepEqual(heard, [true], 'the waiting began once and has not ended');
  pause.toggle();
  assert.deepEqual(heard, [true, false]);
});

test('a pause by hand can be released: once, and releasing nothing changes nothing', () => {
  const { pause, heard } = setup();
  pause.release();
  assert.deepEqual(heard, []);
  pause.toggle();
  pause.release();
  pause.release();
  assert.equal(pause.on, false);
  assert.deepEqual(heard, [true, false]);
});
