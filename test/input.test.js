import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindKeys, bindPad, COMMAND_KEYS, makeControls, HOLD_KEYS } from '../src/app/input.js';
import { fakeElement } from './helpers/fakePage.js';

/** The two sides of the world as the controls read them now. */
function sides(controls) {
  const { left, right } = controls.read();
  return { left, right };
}

function keyboard() {
  const target = fakeElement();
  const controls = makeControls();
  const commands = [];
  bindKeys(target, controls, (command) => commands.push(command));
  return { target, controls, commands };
}

test('the arrow keys, and A and D, hold the two sides of the world', () => {
  const { target, controls } = keyboard();
  assert.deepEqual(sides(controls), { left: false, right: false });
  target.fire('keydown', { code: 'ArrowRight' });
  assert.deepEqual(sides(controls), { left: false, right: true });
  target.fire('keyup', { code: 'ArrowRight' });
  target.fire('keydown', { code: 'KeyA' });
  assert.deepEqual(sides(controls), { left: true, right: false });
  target.fire('keydown', { code: 'KeyD' });
  assert.deepEqual(sides(controls), { left: true, right: true });
});

test('two keys on the same side hold it until both are let go', () => {
  const { target, controls } = keyboard();
  target.fire('keydown', { code: 'ArrowLeft' });
  target.fire('keydown', { code: 'KeyA' });
  target.fire('keyup', { code: 'ArrowLeft' });
  assert.equal(controls.read().left, true);
  target.fire('keyup', { code: 'KeyA' });
  assert.equal(controls.read().left, false);
});

test('space, W and the up arrow hold both sides at once', () => {
  for (const code of ['Space', 'KeyW', 'ArrowUp']) {
    const { target, controls } = keyboard();
    target.fire('keydown', { code });
    assert.deepEqual(sides(controls), { left: true, right: true });
    target.fire('keyup', { code });
    assert.deepEqual(sides(controls), { left: false, right: false });
  }
});

test('R starts again, P turns the demo on and off, Enter goes on to the next level: one key each', () => {
  const { target, controls, commands } = keyboard();
  target.fire('keydown', { code: 'KeyR' });
  target.fire('keydown', { code: 'KeyP' });
  target.fire('keydown', { code: 'Enter' });
  target.fire('keydown', { code: 'KeyN' });
  assert.deepEqual(commands, ['restart', 'demo', 'next', 'next']);
  assert.deepEqual(sides(controls), { left: false, right: false });
  target.fire('keydown', { code: 'KeyM' });
  target.fire('keydown', { code: 'Escape' });
  assert.deepEqual(commands.slice(4), ['map', 'map'], 'M or Escape goes back to the map');
  target.fire('keydown', { code: 'KeyT' });
  assert.equal(commands.at(-1), 'board', 'T opens the tables');
  target.fire('keydown', { code: 'KeyK' });
  target.fire('keydown', { code: 'Pause' });
  assert.deepEqual(commands.slice(-2), ['pause', 'pause'], 'K pauses, and so does the key that is called Pause: P is the demo\'s');
  assert.deepEqual(Object.keys(COMMAND_KEYS).sort(), ['Enter', 'Escape', 'KeyK', 'KeyM', 'KeyN', 'KeyP', 'KeyR', 'KeyT', 'Pause']);
});

test('while the keys belong to something else, the map or a question, the game leaves them alone', () => {
  const target = fakeElement();
  const controls = makeControls();
  const commands = [];
  let playing = false;
  bindKeys(target, controls, (command) => commands.push(command), () => playing);
  const right = target.fire('keydown', { code: 'ArrowRight' });
  const enter = target.fire('keydown', { code: 'Enter' });
  assert.deepEqual([right.prevented, enter.prevented], [false, false], 'Enter still presses the button that has the focus');
  assert.deepEqual(commands, []);
  assert.deepEqual(sides(controls), { left: false, right: false });
  playing = true;
  target.fire('keydown', { code: 'ArrowRight' });
  assert.deepEqual(sides(controls), { left: false, right: true });
});

test('S or the down arrow splits; G or Shift gathers for as long as it is held', () => {
  const { target, controls } = keyboard();
  target.fire('keydown', { code: 'KeyS' });
  assert.deepEqual(controls.read(), { left: false, right: false, split: true, gather: false });
  target.fire('keyup', { code: 'KeyS' });
  target.fire('keydown', { code: 'ArrowDown' });
  assert.equal(controls.read().split, true);
  target.fire('keyup', { code: 'ArrowDown' });
  assert.equal(controls.read().split, false);
  target.fire('keydown', { code: 'KeyG' });
  target.fire('keydown', { code: 'ArrowRight' });
  assert.deepEqual(controls.read(), { left: false, right: true, split: false, gather: true }, 'gather while tilting');
  target.fire('keyup', { code: 'KeyG' });
  assert.equal(controls.read().gather, false);
  target.fire('keydown', { code: 'ShiftLeft' });
  assert.equal(controls.read().gather, true);
  assert.deepEqual(HOLD_KEYS.KeyS, ['split']);
});

test('split and gather each have a touch control: a tap splits, a hold gathers beside a tilting thumb', () => {
  const controls = makeControls();
  const pads = { split: fakeElement(), gather: fakeElement(), left: fakeElement() };
  for (const [what, pad] of Object.entries(pads)) bindPad(pad, controls, what);
  pads.split.fire('pointerdown', { pointerId: 1 });
  pads.split.fire('pointerup', { pointerId: 1 });
  assert.equal(controls.read().split, true, 'a tap is read once');
  assert.equal(controls.read().split, false);
  pads.gather.fire('pointerdown', { pointerId: 2 });
  pads.left.fire('pointerdown', { pointerId: 3 });
  assert.deepEqual(controls.read(), { left: true, right: false, split: false, gather: true });
  assert.deepEqual(controls.read(), { left: true, right: false, split: false, gather: true }, 'held as long as the fingers stay');
  pads.gather.fire('pointerup', { pointerId: 2 });
  assert.equal(controls.read().gather, false);
});

test('the game keeps its keys from scrolling the page and leaves other keys alone', () => {
  const { target, controls, commands } = keyboard();
  assert.equal(target.fire('keydown', { code: 'ArrowLeft' }).prevented, true);
  assert.equal(target.fire('keydown', { code: 'ArrowLeft', repeat: true }).prevented, true);
  assert.equal(target.fire('keydown', { code: 'KeyQ' }).prevented, false);
  assert.equal(target.fire('keydown', { code: 'KeyR', metaKey: true }).prevented, false, 'the browser keeps its shortcuts');
  target.fire('keydown', { code: 'KeyP', repeat: true });
  assert.deepEqual(commands, []);
  assert.deepEqual(sides(controls), { left: true, right: false });
});

test('a window that loses focus lets go of everything', () => {
  const { target, controls } = keyboard();
  target.fire('keydown', { code: 'ArrowLeft' });
  target.fire('keydown', { code: 'ArrowRight' });
  controls.read();
  target.fire('blur');
  assert.deepEqual(sides(controls), { left: false, right: false });
});

test('a tap shorter than one picture is still read once, then gone', () => {
  const { target, controls } = keyboard();
  target.fire('keydown', { code: 'ArrowLeft' });
  target.fire('keyup', { code: 'ArrowLeft' });
  assert.deepEqual(sides(controls), { left: true, right: false });
  assert.deepEqual(sides(controls), { left: false, right: false });
});

test('a touch control holds its side while a finger is on it', () => {
  const controls = makeControls();
  const left = fakeElement();
  const right = fakeElement();
  bindPad(left, controls, 'left');
  bindPad(right, controls, 'right');
  assert.equal(left.fire('pointerdown', { pointerId: 1 }).prevented, true);
  assert.deepEqual(sides(controls), { left: true, right: false });
  right.fire('pointerdown', { pointerId: 2 });
  assert.deepEqual(sides(controls), { left: true, right: true }, 'two thumbs charge the bump');
  left.fire('pointerup', { pointerId: 1 });
  assert.deepEqual(sides(controls), { left: false, right: true });
  right.fire('pointercancel', { pointerId: 2 });
  assert.deepEqual(sides(controls), { left: false, right: false });
});

test('two fingers on one control hold it until both are lifted, and no menu pops up', () => {
  const controls = makeControls();
  const pad = fakeElement();
  bindPad(pad, controls, 'right');
  pad.fire('pointerdown', { pointerId: 1 });
  pad.fire('pointerdown', { pointerId: 2 });
  pad.fire('lostpointercapture', { pointerId: 1 });
  assert.equal(controls.read().right, true);
  pad.fire('pointerup', { pointerId: 2 });
  assert.equal(controls.read().right, false);
  assert.equal(pad.fire('contextmenu').prevented, true);
});

test('a pointer that cannot be captured still holds its side', () => {
  const controls = makeControls();
  const pad = fakeElement();
  pad.setPointerCapture = () => { throw new Error('No active pointer with the given id'); };
  bindPad(pad, controls, 'left');
  pad.fire('pointerdown', { pointerId: 7 });
  assert.equal(controls.read().left, true);
});
