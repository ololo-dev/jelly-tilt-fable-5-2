import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindKeys, bindPad, createControls } from '../src/ui/controls.js';
import { BOTH, fakeElement, fakeEvent, LEFT, NONE, RIGHT } from './helpers.js';

function keyboard() {
  const target = new EventTarget();
  const controls = createControls();
  const done = [];
  const actions = Object.fromEntries(['restart', 'demo', 'bones', 'takeBack', 'pause', 'quiet', 'calm'].map((name) => [name, () => done.push(name)]));
  bindKeys(target, controls, actions);
  const send = (type, fields) => {
    const event = fakeEvent(type, fields);
    target.dispatchEvent(event);
    return event;
  };
  return { controls, done, send };
}

test('the arrow keys and A and D hold the two sides', () => {
  const { controls, send } = keyboard();
  send('keydown', { code: 'ArrowRight' });
  assert.deepEqual(controls.held(), RIGHT);
  send('keydown', { code: 'KeyA' });
  assert.deepEqual(controls.held(), BOTH);
  send('keyup', { code: 'ArrowRight' });
  assert.deepEqual(controls.held(), LEFT);
  send('keyup', { code: 'KeyA' });
  assert.deepEqual(controls.held(), NONE);
});

test('a side stays held until every key on it is let go', () => {
  const { controls, send } = keyboard();
  send('keydown', { code: 'ArrowLeft' });
  send('keydown', { code: 'KeyA' });
  send('keyup', { code: 'ArrowLeft' });
  assert.deepEqual(controls.held(), LEFT);
});

test('keys sent with only their name work too', () => {
  const { controls, done, send } = keyboard();
  send('keydown', { key: 'd' });
  assert.deepEqual(controls.held(), RIGHT);
  send('keyup', { key: 'D' });
  send('keydown', { key: 'ArrowLeft' });
  assert.deepEqual(controls.held(), LEFT);
  send('keydown', { key: 'r' });
  assert.deepEqual(done, ['restart']);
});

test('one key each starts again, toggles the demo, shows the ring and takes the world back', () => {
  const { done, send } = keyboard();
  for (const code of ['KeyR', 'KeyP', 'KeyB', 'Escape', 'KeyZ']) send('keydown', { code });
  assert.deepEqual(done, ['restart', 'demo', 'bones', 'takeBack']);
});

test('the space bar pauses, and is kept from scrolling the page or pressing the button in focus', () => {
  const { done, send } = keyboard();
  assert.equal(send('keydown', { code: 'Space' }).defaultPrevented, true);
  assert.equal(send('keyup', { code: 'Space' }).defaultPrevented, true);
  send('keydown', { key: ' ' });
  assert.deepEqual(done, ['pause', 'pause']);
  assert.equal(send('keyup', { code: 'KeyR' }).defaultPrevented, false);
});

test('one key each turns the sound and less motion on and off', () => {
  const { done, send } = keyboard();
  for (const code of ['KeyQ', 'KeyC']) send('keydown', { code });
  assert.deepEqual(done, ['quiet', 'calm']);
});

test('tilt keys do not scroll the page; repeats and shortcuts are left alone', () => {
  const { controls, done, send } = keyboard();
  assert.equal(send('keydown', { code: 'ArrowLeft' }).defaultPrevented, true);
  assert.equal(send('keydown', { code: 'KeyR', repeat: true }).defaultPrevented, false);
  send('keydown', { code: 'KeyR', metaKey: true });
  send('keydown', { code: 'KeyD', ctrlKey: true });
  assert.deepEqual(done, []);
  assert.deepEqual(controls.held(), LEFT);
});

test('losing focus lets go of everything', () => {
  const { controls, send } = keyboard();
  send('keydown', { code: 'ArrowLeft' });
  send('keydown', { code: 'ArrowRight' });
  send('blur');
  assert.deepEqual(controls.held(), NONE);
});

test('a pad holds its side while a finger is on it', () => {
  const controls = createControls();
  const pad = fakeElement();
  bindPad(pad, 'right', controls);
  const down = fakeEvent('pointerdown', { pointerId: 7 });
  pad.dispatchEvent(down);
  assert.deepEqual(controls.held(), RIGHT);
  assert.equal(pad.captured, 7);
  assert.equal(down.defaultPrevented, true);
  pad.dispatchEvent(fakeEvent('pointerup', { pointerId: 7 }));
  assert.deepEqual(controls.held(), NONE);
});

test('two pads held together hold both sides; a cancelled touch lets go', () => {
  const controls = createControls();
  const [left, right] = [fakeElement(), fakeElement()];
  bindPad(left, 'left', controls);
  bindPad(right, 'right', controls);
  left.dispatchEvent(fakeEvent('pointerdown', { pointerId: 1 }));
  right.dispatchEvent(fakeEvent('pointerdown', { pointerId: 2 }));
  assert.deepEqual(controls.held(), BOTH);
  left.dispatchEvent(fakeEvent('pointercancel', { pointerId: 1 }));
  right.dispatchEvent(fakeEvent('lostpointercapture', { pointerId: 2 }));
  assert.deepEqual(controls.held(), NONE);
});

test('a long press on a pad does not open a menu', () => {
  const pad = fakeElement();
  bindPad(pad, 'left', createControls());
  const menu = fakeEvent('contextmenu');
  pad.dispatchEvent(menu);
  assert.equal(menu.defaultPrevented, true);
});
