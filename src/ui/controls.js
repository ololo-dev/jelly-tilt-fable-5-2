// Keys and touch pads in, held controls and actions out. The four controls
// are the two tilts, split and gather; one is held while anything holds it:
// a key, its twin, or a finger on its pad.

const HOLD_KEYS = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'split',
  KeyW: 'split',
  ArrowDown: 'gather',
  KeyS: 'gather',
};
const ACTION_KEYS = {
  KeyR: 'restart',
  KeyP: 'demo',
  KeyB: 'bones',
  Escape: 'takeBack',
  Enter: 'goOn',
  KeyN: 'goOn',
  KeyM: 'map',
  Space: 'pause',
  KeyQ: 'quiet',
  KeyC: 'calm',
};
const OURS_ALONE = new Set([...Object.keys(HOLD_KEYS), 'Space']); // keys the browser must not also scroll or press a button with
const PAD_RELEASES = ['pointerup', 'pointercancel', 'lostpointercapture'];

export function createControls() {
  const holders = { left: new Set(), right: new Set(), split: new Set(), gather: new Set() };
  const tapped = new Set(); // pressed since the last look, so a tap shorter than a step still counts
  return {
    press(name, source) {
      holders[name].add(source);
      tapped.add(name);
    },
    release: (name, source) => holders[name].delete(source),
    releaseAll() {
      Object.values(holders).forEach((set) => set.clear());
      tapped.clear();
    },
    /** What is held now. Each look also uses up the taps before it. */
    held() {
      const now = Object.fromEntries(Object.entries(holders).map(([name, set]) => [name, set.size > 0 || tapped.has(name)]));
      tapped.clear();
      return now;
    },
  };
}

/** The physical key of an event, whether or not the sender filled in `code`. */
function keyName(event) {
  if (event.code) return event.code;
  if (event.key === ' ') return 'Space';
  return event.key.length === 1 ? `Key${event.key.toUpperCase()}` : event.key;
}

function onKeyDown(event, controls, actions) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const name = keyName(event);
  if (HOLD_KEYS[name]) controls.press(HOLD_KEYS[name], name);
  else actions[ACTION_KEYS[name]]?.();
  if (OURS_ALONE.has(name)) event.preventDefault();
}

/** Tilt and action keys on a window. Losing focus lets go of everything. */
export function bindKeys(target, controls, actions) {
  target.addEventListener('keydown', (event) => onKeyDown(event, controls, actions));
  target.addEventListener('keyup', (event) => {
    const name = keyName(event);
    if (HOLD_KEYS[name]) controls.release(HOLD_KEYS[name], name);
    if (OURS_ALONE.has(name)) event.preventDefault(); // or the space bar would also press the button in focus
  });
  target.addEventListener('blur', controls.releaseAll);
}

/** One on-screen pad for one side; every finger on it is its own holder. */
export function bindPad(pad, side, controls) {
  pad.addEventListener('pointerdown', (event) => {
    pad.setPointerCapture?.(event.pointerId);
    controls.press(side, `pointer${event.pointerId}`);
    event.preventDefault();
  });
  for (const type of PAD_RELEASES) {
    pad.addEventListener(type, (event) => controls.release(side, `pointer${event.pointerId}`));
  }
  pad.addEventListener('contextmenu', (event) => event.preventDefault());
}
