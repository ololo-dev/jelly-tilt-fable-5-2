// Leaning the phone: the angle the device is held at becomes the tilt of
// the world, degree for degree, as far as the world tilts and no further.
// It works through the rules, not around them: it holds the tilt control of
// the side the world still has to swing to, as a thumb would.

import { MAX_TILT_DEGREES } from '../core/constants.js';

const LEVEL_DEGREES = 1.5; // a phone held this near to level is level
const SENSOR_WAIT_MS = 1500; // a device that has said nothing by then cannot be leaned

const RADIANS = Math.PI / 180;

/**
 * How far the right side of the screen hangs below the left, in degrees,
 * no further than the world tilts. `reading` is a deviceorientation event:
 * from its beta and gamma comes the way down as the phone sees it, so the
 * answer is the same whether the phone lies flat or is held up, and
 * `screenAngle` says which edge of the phone is the bottom of the page.
 */
export function leanDegrees(reading, screenAngle = 0) {
  const [beta, gamma] = [(reading.beta ?? 0) * RADIANS, (reading.gamma ?? 0) * RADIANS];
  const down = { x: Math.cos(beta) * Math.sin(gamma), y: -Math.sin(beta) }; // along the phone's own right and top
  const quarter = (((screenAngle / 90) % 4) + 4) % 4;
  const alongScreen = [down.x, -down.y, -down.x, down.y][quarter] ?? down.x;
  const degrees = Math.asin(Math.max(-1, Math.min(1, alongScreen))) / RADIANS;
  return Math.max(-MAX_TILT_DEGREES, Math.min(MAX_TILT_DEGREES, degrees));
}

/**
 * The tilt controls to hold so that the world, now at `lean` (-1 to 1),
 * swings to the phone's angle: the control of that side while the world is
 * short of it, and for good at full tilt, as a thumb would hold it.
 */
export function leanKeys(degrees, lean) {
  const wanted = Math.abs(degrees) < LEVEL_DEGREES ? 0 : degrees / MAX_TILT_DEGREES;
  const side = Math.sign(wanted);
  const held = side * lean < side * wanted || Math.abs(wanted) === 1;
  return { left: side < 0 && held, right: side > 0 && held };
}

/** The held controls with the phone's lean added. A thumb on a tilt pad takes the tilt over, so a bump is still both pads. */
export function withLean(held, degrees, lean) {
  if (held.left || held.right) return held;
  return { ...held, ...leanKeys(degrees, lean) };
}

/**
 * The phone's own sense of how it is held. `device` is the window: its
 * DeviceOrientationEvent, its screen, its navigator and its timer are all it needs.
 */
export function createTilting(device) {
  let reading = null;
  let senseless = false; // it was turned on and said nothing: a touch screen with no sensor behind it
  let heard; // called with the first reading after it is turned on
  const listen = (event) => {
    reading = event.gamma === null || event.gamma === undefined ? null : event;
    if (reading) heard(true);
  };
  const turnOff = () => {
    device.removeEventListener('deviceorientation', listen);
    reading = null;
  };
  /** Whether the device may be read: phones ask the player first, and only after a touch. */
  const allowed = async () => {
    const ask = device.DeviceOrientationEvent.requestPermission;
    return !ask || (await ask.call(device.DeviceOrientationEvent).catch(() => 'denied')) === 'granted';
  };
  return {
    /** Whether this device can be leaned at all, as far as is known: a touch device that reports how it is held. */
    possible: () => !senseless && Boolean(device.DeviceOrientationEvent) && device.navigator.maxTouchPoints > 0,
    /** Start listening; resolves to whether the lean of the device is now being read. */
    async turnOn() {
      if (!(await allowed())) return false;
      device.addEventListener('deviceorientation', listen);
      senseless = !(await new Promise((resolve) => {
        heard = resolve;
        device.setTimeout(resolve, SENSOR_WAIT_MS, false);
      }));
      if (senseless) turnOff();
      return !senseless;
    },
    turnOff,
    /** The lean of the phone now; level until it has said anything. */
    degrees: () => (reading ? leanDegrees(reading, device.screen?.orientation?.angle ?? device.orientation ?? 0) : 0),
  };
}
