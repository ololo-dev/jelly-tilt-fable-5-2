// Keys and touch, folded into the one thing the world understands: what is
// held. The two sides of the world, split and gather can each be held by
// several keys and fingers at once.

/** Everything that can be held. */
const HOLDS = ['left', 'right', 'split', 'gather'];

/** Keys that hold something. Up, W and Space hold both sides: they charge the bump. */
export const HOLD_KEYS = Object.freeze({
  ArrowLeft: ['left'],
  KeyA: ['left'],
  ArrowRight: ['right'],
  KeyD: ['right'],
  ArrowUp: ['left', 'right'],
  KeyW: ['left', 'right'],
  Space: ['left', 'right'],
  ArrowDown: ['split'],
  KeyS: ['split'],
  KeyG: ['gather'],
  ShiftLeft: ['gather'],
  ShiftRight: ['gather'],
});

/** Keys that give a command instead of holding something. */
export const COMMAND_KEYS = Object.freeze({
  KeyR: 'restart',
  KeyP: 'demo',
  KeyK: 'pause',
  Pause: 'pause',
  Enter: 'next',
  KeyN: 'next',
  KeyM: 'map',
  KeyT: 'board',
  Escape: 'map',
});

/** Tracks who is holding what. */
export function makeControls() {
  const holders = Object.fromEntries(HOLDS.map((what) => [what, new Set()]));
  // A tap shorter than one picture still counts: it is remembered until it has been read once.
  const tapped = new Set();
  return {
    /** A key or finger (named by `who`) takes hold of a side, of split or of gather. */
    hold(what, who) {
      holders[what].add(who);
      tapped.add(what);
    },
    /** That key or finger lets go of everything it held. */
    release(who) {
      for (const what of HOLDS) holders[what].delete(who);
    },
    releaseAll() {
      for (const what of HOLDS) holders[what].clear();
    },
    /** What is held now, or was since the last read. @returns {import('../rules/world.js').Input} */
    read() {
      const input = Object.fromEntries(HOLDS.map((what) => [what, tapped.has(what) || holders[what].size > 0]));
      tapped.clear();
      return input;
    },
  };
}

function hasModifier(event) {
  return event.metaKey || event.ctrlKey || event.altKey;
}

/**
 * Listen for the game's keys on `target`.
 * @param {EventTarget} target
 * @param {ReturnType<typeof makeControls>} controls
 * @param {(command: string) => void} onCommand
 * @param {() => boolean} [isPlaying]  false while the keys belong to something else: the map, a question
 */
export function bindKeys(target, controls, onCommand, isPlaying = () => true) {
  target.addEventListener('keydown', (event) => {
    const holds = HOLD_KEYS[event.code];
    const command = COMMAND_KEYS[event.code];
    if (hasModifier(event) || !(holds || command) || !isPlaying()) return;
    // The game's keys never scroll the page, not even while they repeat.
    event.preventDefault();
    if (event.repeat) return;
    if (command) onCommand(command);
    else for (const what of holds) controls.hold(what, event.code);
  });
  target.addEventListener('keyup', (event) => controls.release(event.code));
  target.addEventListener('blur', () => controls.releaseAll());
}

// Keeps a finger that slides off a control holding it. A pointer that cannot be
// captured (a scripted one, say) simply is not: the control works without it.
function capture(element, pointerId) {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    // Nothing to do: capture is a comfort, not a need.
  }
}

/**
 * Make an element a touch control that holds one thing while a finger is on it.
 * @param {EventTarget} element
 * @param {'left' | 'right' | 'split' | 'gather'} what
 */
export function bindPad(element, controls, what) {
  const who = (event) => `pad-${what}-${event.pointerId}`;
  element.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    controls.hold(what, who(event));
    capture(element, event.pointerId);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    element.addEventListener(type, (event) => controls.release(who(event)));
  }
  element.addEventListener('contextmenu', (event) => event.preventDefault());
}
