import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTilting, leanDegrees, leanKeys, withLean } from '../src/ui/tilting.js';
import { BOTH, GATHER, holding, LEFT, NONE, RIGHT } from './helpers.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);

/** A stand-in for the window of a phone. */
function phone({ touch = 5, permission, angle } = {}) {
  const device = new EventTarget();
  device.navigator = { maxTouchPoints: touch };
  device.screen = angle === undefined ? undefined : { orientation: { angle } };
  device.DeviceOrientationEvent = permission ? { requestPermission: permission } : {};
  device.lean = (reading) => device.dispatchEvent(Object.assign(new Event('deviceorientation'), reading));
  device.setTimeout = (done, ms, ...say) => (device.giveUp = () => done(...say));
  return device;
}

/** Turn the leaning on: the phone is asked, and answers with its first reading, held level. */
async function turnedOn(device) {
  const tilting = createTilting(device);
  const turning = tilting.turnOn();
  await new Promise(setImmediate);
  device.lean({ beta: 0, gamma: 0 });
  assert.equal(await turning, true);
  return tilting;
}

test('a phone lying flat leans degree for degree', () => {
  near(leanDegrees({ beta: 0, gamma: 12 }), 12);
  near(leanDegrees({ beta: 0, gamma: -20 }), -20);
});

test('held up or lying back, turning it like a wheel is the same lean', () => {
  // the phone upright (beta 90) and turned 15 degrees clockwise reads as beta 75, gamma 90 at the limit;
  // lying back at 40 degrees and leaned so that its right edge hangs 15 degrees is this reading:
  const beta = 40;
  const gamma = (Math.asin(Math.sin((15 * Math.PI) / 180) / Math.cos((beta * Math.PI) / 180)) * 180) / Math.PI;
  near(leanDegrees({ beta, gamma }), 15);
});

test('the lean goes as far as the world tilts and no further', () => {
  assert.equal(leanDegrees({ beta: 0, gamma: 55 }), 30);
  assert.equal(leanDegrees({ beta: 0, gamma: -80 }), -30);
});

test('on its side, the long edge of the phone is the horizon', () => {
  near(leanDegrees({ beta: 10, gamma: 0 }, 90), 10);
  near(leanDegrees({ beta: 10, gamma: 0 }, 270), -10);
  near(leanDegrees({ beta: 10, gamma: 0 }, -90), -10);
  near(leanDegrees({ beta: 0, gamma: 10 }, 180), -10);
});

test('a reading with nothing in it is level', () => {
  assert.equal(leanDegrees({}), 0);
});

test('the tilt of the side the world still has to swing to is held', () => {
  assert.deepEqual(leanKeys(15, 0), { left: false, right: true });
  assert.deepEqual(leanKeys(15, 0.5), { left: false, right: false });
  assert.deepEqual(leanKeys(-20, -0.5), { left: true, right: false });
  assert.deepEqual(leanKeys(-20, -0.7), { left: false, right: false });
});

test('at full tilt the control stays held, as a thumb would hold it', () => {
  assert.deepEqual(leanKeys(-30, -1), { left: true, right: false });
  assert.deepEqual(leanKeys(30, 1), { left: false, right: true });
});

test('holding the phone level lets the world swing back', () => {
  assert.deepEqual(leanKeys(0.8, 0.7), { left: false, right: false });
  assert.deepEqual(leanKeys(-1, -0.4), { left: false, right: false });
});

test('the thumbs keep their controls: a pad held takes the tilt, gather is passed on', () => {
  assert.deepEqual(withLean(NONE, 20, 0), RIGHT);
  assert.deepEqual(withLean(GATHER, -20, 0), holding('gather', 'left'));
  assert.deepEqual(withLean(LEFT, 20, 0), LEFT);
  assert.deepEqual(withLean(BOTH, 20, 0), BOTH);
});

test('a device that cannot be leaned says so', () => {
  assert.equal(createTilting(phone()).possible(), true);
  assert.equal(createTilting(phone({ touch: 0 })).possible(), false);
  assert.equal(createTilting({ navigator: { maxTouchPoints: 5 } }).possible(), false);
});

test('turned on, it reads the lean of the phone; turned off, it is level again', async () => {
  const device = phone();
  assert.equal(createTilting(device).degrees(), 0);
  const tilting = await turnedOn(device);
  device.lean({ beta: 0, gamma: 14 });
  near(tilting.degrees(), 14);
  device.lean({ beta: null, gamma: null });
  assert.equal(tilting.degrees(), 0, 'a device with no sensor sends empty readings');
  device.lean({ beta: 0, gamma: 14 });
  tilting.turnOff();
  assert.equal(tilting.degrees(), 0);
  device.lean({ beta: 0, gamma: 14 });
  assert.equal(tilting.degrees(), 0);
});

test('the way the screen is turned is taken from the device', async () => {
  for (const [device, expected] of [[phone({ angle: 90 }), 10], [Object.assign(phone(), { orientation: -90 }), -10]]) {
    const tilting = await turnedOn(device);
    device.lean({ beta: 10, gamma: 0 });
    near(tilting.degrees(), expected);
  }
});

test('a phone that asks first is asked, and may say no', async () => {
  const asked = [];
  const answer = (reply) => () => {
    asked.push(reply);
    return reply === 'broken' ? Promise.reject(new Error('no')) : Promise.resolve(reply);
  };
  await turnedOn(phone({ permission: answer('granted') }));
  for (const reply of ['denied', 'broken']) {
    const device = phone({ permission: answer(reply) });
    const tilting = createTilting(device);
    assert.equal(await tilting.turnOn(), false);
    device.lean({ beta: 0, gamma: 14 });
    assert.equal(tilting.degrees(), 0);
  }
  assert.deepEqual(asked, ['granted', 'denied', 'broken']);
});

test('a touch screen with no sensor behind it says nothing: leaning stays off and is no longer offered', async () => {
  const device = phone();
  const tilting = createTilting(device);
  const turning = tilting.turnOn();
  await new Promise(setImmediate);
  device.lean({ beta: null, gamma: null });
  assert.equal(tilting.possible(), true, 'not known yet');
  device.giveUp();
  assert.equal(await turning, false);
  assert.equal(tilting.possible(), false);
  device.lean({ beta: 0, gamma: 14 });
  assert.equal(tilting.degrees(), 0);
});
