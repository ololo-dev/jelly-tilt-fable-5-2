// One sitting: which level is open, its world, and who is holding it. In play the
// player's hands hold the world and what they do is recorded, step by step; in demo
// a recording does: the level's walkthrough, or any other run of the level. The
// player takes the world back by holding anything.

import { resultOf } from '../rules/play.js';
import { emptyProgress, markPassed, openedCount, recordRun } from '../rules/progress.js';
import { starsOf } from '../rules/stars.js';
import { inputAt } from '../rules/walkthrough.js';
import { makeWorld, stepWorld } from '../rules/world.js';

/** @typedef {'play' | 'demo'} Mode */

const holdsAnything = (hands) => hands.left || hands.right || hands.split || hands.gather;

function holdOf(input) {
  if (input.left && input.right) return 'both';
  if (input.left) return 'left';
  return input.right ? 'right' : 'none';
}

/** An input as an entry of a recording. */
function entryOf(step, input) {
  return { step, hold: holdOf(input), ...(input.split && { split: true }), ...(input.gather && { gather: true }) };
}

const sameHold = (a, b) => a && a.hold === b.hold && Boolean(a.split) === Boolean(b.split) && Boolean(a.gather) === Boolean(b.gather);

// Which level is open, and how the player gets from one to another.
function travels(session, levels) {
  function enter(index) {
    session.index = index;
    session.level = levels[index];
    session.script = session.level.walkthrough;
    session.restart();
  }

  return {
    /** How many levels are open: the first, and every level after a finished one. */
    get opened() {
      return Math.max(session.reached, openedCount(session.progress, levels.length));
    },

    /** Open a level whether it has been reached or not: for the address and the tools. */
    open(index) {
      session.reached = Math.max(session.reached, index + 1);
      session.guest = null;
      enter(index);
    },

    /**
     * Watch a run from the tables in its level, from the start to the flag. It is somebody
     * else's run: it opens nothing, earns nothing, and the world is not taken over from it.
     * @param {object[]} recording
     * @param {string} name  whose run it is
     */
    watchRun(index, recording, name) {
      if (!session.guest) session.home = session.whereNow();
      session.guest = { name };
      session.mode = 'demo';
      enter(index);
      session.script = recording;
    },

    /** Stop watching a run from the tables: back to the level the player was at. */
    leaveRun() {
      if (!session.guest) return;
      session.mode = 'play';
      session.open(session.home);
    },

    /** Open another level, if it has been reached. @returns {boolean} true when it opened */
    goTo(index) {
      if (index < 0 || index >= session.opened) return false;
      session.open(index);
      return true;
    },

    /** Open a level from the map, to be played by hand. @returns {boolean} true when it opened */
    pick(index) {
      session.mode = 'play';
      return session.goTo(index);
    },

    /** Forget everything that was done: the world is new again. */
    forget() {
      session.progress = emptyProgress();
      session.reached = 1;
      session.mode = 'play';
      session.open(0);
    },

    /** True when the level is finished and another one comes after it. */
    hasNext() {
      return session.world.finished && !session.guest && session.index + 1 < levels.length;
    },

    /** Where the player stands on the map: at the level just played, or at the next once that one is finished. */
    whereNow() {
      return session.hasNext() ? session.index + 1 : session.index;
    },
  };
}

// The run of the level that is open: started, played or watched, recorded and closed.
function runs(session, levels) {
  // Write down what is held, when it changes.
  function note(input) {
    const entry = entryOf(session.world.steps, input);
    if (!sameHold(session.recording.at(-1), entry)) session.recording.push(entry);
  }

  // A run begins, here or after every blob was lost: so does its recording.
  function begin() {
    session.recording = [];
    session.byHand = session.mode === 'play';
    session.result = null;
  }

  // The run is over: say how it went, and keep it if it was the player's own.
  function close() {
    const result = resultOf(session.world);
    const counted = session.byHand && session.mode === 'play';
    session.result = { ...result, earned: starsOf(session.level, result), counted };
    if (session.guest) return;
    session.progress = counted ? recordRun(session.progress, result) : markPassed(session.progress, result.level);
    session.reached = Math.max(session.reached, Math.min(levels.length, session.index + 2));
  }

  function inputFor(hands) {
    if (session.mode === 'demo' && !session.guest && holdsAnything(hands)) session.mode = 'play';
    return session.mode === 'demo' ? inputAt(session.script, session.world.steps) : hands;
  }

  return {
    /** Start the level again, in the same mode. */
    restart() {
      session.world = makeWorld(session.level);
      begin();
    },

    /** Turn the demo on (the walkthrough, from the start of the level) or off (the player carries on from here). */
    toggleDemo() {
      if (session.guest) return;
      if (session.mode === 'demo') session.mode = 'play';
      else session.watch(session.level.walkthrough);
    },

    /** Play a recording of this level from its start, the way demo mode plays the walkthrough. */
    watch(recording) {
      session.mode = 'demo';
      session.script = recording;
      session.restart();
    },

    /**
     * Advance the world one fixed step.
     * @param {import('../rules/world.js').Input} hands  what the player holds
     * @returns {import('../rules/world.js').WorldEvent[]} what happened in this step
     */
    step(hands) {
      const { world } = session;
      const input = inputFor(hands);
      const wasFinished = world.finished;
      if (session.mode === 'play' && !wasFinished) note(input);
      stepWorld(world, input);
      if (world.events.some((event) => event.type === 'startover')) begin();
      if (world.finished && !wasFinished) close();
      return world.events;
    },
  };
}

/**
 * @param {import('../rules/levels.js').Level[]} levels  in the order they open
 * @param {number} [first]  which level to open, counted from 0
 * @param {import('../rules/progress.js').Progress} [progress]  what the player has done before
 */
export function makeSession(levels, first = 0, progress = emptyProgress()) {
  const session = {
    levels,
    index: first,
    level: levels[first],
    world: makeWorld(levels[first]),
    /** @type {Mode} */
    mode: 'play',
    progress,
    /** How many levels this sitting may open, whatever was finished before: the address can ask for any. */
    reached: first + 1,
    /** What demo mode plays: the walkthrough of the level, or a run picked to be watched. */
    script: levels[first].walkthrough,
    /** What the player has held since the level started, each change at its step. */
    recording: [],
    /** True while the run has been the player's own from its first step. */
    byHand: true,
    /** Whose run is being watched, while one from the tables is: {name}. @type {null | {name: string}} */
    guest: null,
    /** Where the player stood on the map before watching a run from the tables, counted from 0. */
    home: first,
    /**
     * How the run ended, once it has: the result, its stars one by one, and whether it counts.
     * @type {null | (import('../rules/play.js').Result & {earned: ReturnType<typeof starsOf>, counted: boolean})}
     */
    result: null,
  };
  Object.defineProperties(session, Object.getOwnPropertyDescriptors(travels(session, levels)));
  return Object.assign(session, runs(session, levels));
}
