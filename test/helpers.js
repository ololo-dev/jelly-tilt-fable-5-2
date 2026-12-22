// Shared by the test suites: held keys, short runs of the world, and
// stand-ins for the browser's canvas and elements.

import { blobCentre, createBlob } from '../src/core/blob.js';
import { STEP_RATE } from '../src/core/constants.js';
import { createTerrain } from '../src/core/terrain.js';
import { createWorld, NO_KEYS, stepWorld } from '../src/core/world.js';
import { witness } from '../src/ui/happenings.js';

/** A wide floor at height 0, for trying blobs without a level, and gravity straight down. */
export const floor = createTerrain({ ground: [[[-50, 50], [-50, 0], [50, 0], [50, 50]]] });
export const DOWN = { x: 0, y: -10 };

/** The keys of the world with some of them held. */
export function holding(...names) {
  return { ...NO_KEYS, ...Object.fromEntries(names.map((name) => [name, true])) };
}

export const NONE = NO_KEYS;
export const LEFT = holding('left');
export const RIGHT = holding('right');
export const BOTH = holding('left', 'right');
export const SPLIT = holding('split');
export const GATHER = holding('gather');

/** A long flat floor between two walls, with the flag far away; `changes` put things in it. */
export function flatLevel(changes = {}) {
  return {
    id: 0,
    name: 'Flat',
    ground: [[[0, 60], [0, 2], [200, 2], [200, 60]]],
    startX: 3,
    flagX: 199,
    par: 60,
    berries: [],
    walkthrough: [],
    ...changes,
  };
}

/** Short levels, numbered from 1: the flag is a few metres to the right of the start. */
export function shortLevels(count) {
  return Array.from({ length: count }, (_, i) => flatLevel({ id: i + 1, name: `Short ${i + 1}`, flagX: 7, par: 10, walkthrough: [{ step: 0, tilt: 'right' }] }));
}

/** Hold `held` for some seconds of world time; returns everything that happened meanwhile. */
export function watch(world, held, seconds) {
  const seen = [];
  for (let i = 0; i < Math.round(seconds * STEP_RATE); i++) seen.push(...witness(() => world, () => stepWorld(world, held)));
  return seen;
}

/** Where the first blob of the world is and how it moves. */
export function first(world) {
  return blobCentre(world.blobs[0]);
}

/** Hold `held` for some seconds of world time; returns where the first blob is, if one is left. */
export function run(world, held, seconds) {
  for (let i = 0; i < Math.round(seconds * STEP_RATE); i++) stepWorld(world, held);
  return world.blobs.length > 0 ? first(world) : null;
}

/** Hold both tilts for `chargeSeconds`, let go, and return the blob one step later. */
export function bump(world, chargeSeconds) {
  run(world, BOTH, chargeSeconds);
  return run(world, NONE, 1 / STEP_RATE);
}

/** Lift a whole blob to a new centre, at rest. */
export function placeBlob(world, x, y, blob = world.blobs[0]) {
  const centre = blobCentre(blob);
  for (const point of blob.points) {
    Object.assign(point, { x: point.x + x - centre.x, y: point.y + y - centre.y, vx: 0, vy: 0 });
  }
}

/** Make the first blob a blob of `size`, and give it a moment to swell. */
export function grow(world, size) {
  world.blobs[0].size = size;
  return run(world, NONE, 2);
}

/** A world on the flat level with one more blob in it, at x. */
export function twoBlobs(x, changes) {
  const world = createWorld(flatLevel(changes));
  world.blobs.push(createBlob(x, 2.5));
  return world;
}

/** The highest the first blob's centre gets over the next seconds. */
export function apex(world, held, seconds) {
  let top = -Infinity;
  for (let i = 0; i < seconds * STEP_RATE; i++) top = Math.max(top, run(world, held, 1 / STEP_RATE).y);
  return top;
}

/** How wide and how tall a blob is. */
export function span(blob, axis) {
  const values = blob.points.map((point) => point[axis]);
  return Math.max(...values) - Math.min(...values);
}

/** A 2D context that takes any call and remembers it. */
export function fakeCanvas() {
  const calls = [];
  const ctx = new Proxy(
    {},
    {
      get(target, name) {
        if (name in target) return target[name];
        return (...args) => {
          calls.push([name, ...args]);
          return { addColorStop() {} };
        };
      },
    },
  );
  return { ctx, calls, count: (name) => calls.filter((call) => call[0] === name).length };
}

/** An element that keeps what is written to it. */
export function fakeElement() {
  const element = new EventTarget();
  return Object.assign(element, {
    textContent: '',
    innerHTML: '',
    dataset: {},
    attributes: {},
    style: { setProperty: (name, value) => (element.style[name] = value) },
    setAttribute: (name, value) => (element.attributes[name] = value),
    setPointerCapture: (id) => (element.captured = id),
  });
}

/** Stand-ins for the page's elements: any name asked for is an element. */
export function fakeParts() {
  return new Proxy({}, { get: (parts, name) => (parts[name] ??= fakeElement()) });
}

/** A place to keep progress, or the player's choices, that remembers what was saved in it. */
export function fakeStore(progress = {}) {
  const store = { saved: [], load: () => progress, save: (kept) => store.saved.push(structuredClone(kept)) };
  return store;
}

/** A sound that only remembers what it was asked to play. */
export function fakeSound() {
  const sound = {
    played: [],
    rolled: [],
    quiet: null,
    setQuiet: (quiet) => (sound.quiet = quiet),
    play: (event) => sound.played.push(event),
    roll: (speed) => sound.rolled.push(speed),
    kinds: () => sound.played.map((event) => event.kind),
  };
  return sound;
}

/** A phone held at `degrees`, which lets itself be read or not. */
export function fakeTilting({ degrees = 0, possible = true, allowed = true } = {}) {
  const tilting = {
    on: false,
    lean: degrees,
    possible: () => possible,
    turnOn: async () => (tilting.on = allowed),
    turnOff: () => (tilting.on = false),
    degrees: () => tilting.lean,
  };
  return tilting;
}

/** An event with extra fields, as keys and pointers send them. */
export function fakeEvent(type, fields = {}) {
  return Object.assign(new Event(type, { cancelable: true }), fields);
}
