// What is kept between visits, in the browser's storage when it lets us:
// the progress under one key, the player's settings under another. A page
// that may not keep anything still plays.

import { readProgress } from '../core/progress.js';

const PROGRESS_KEY = 'jub-rolls-progress';
const SETTINGS_KEY = 'jub-rolls-settings';

/** The settings as kept text gives them. `calm` is null until the player chooses: then the device decides. */
export function readSettings(text) {
  let kept = null;
  try {
    kept = JSON.parse(text);
  } catch {
    // not ours: the defaults
  }
  return { quiet: kept?.quiet === true, calm: typeof kept?.calm === 'boolean' ? kept.calm : null };
}

/** `storage` is window.localStorage, or anything with its getItem and setItem. */
export function createStore(storage, key = PROGRESS_KEY, read = readProgress) {
  return {
    load() {
      try {
        return read(storage.getItem(key));
      } catch {
        return read(null);
      }
    },
    save(kept) {
      try {
        storage.setItem(key, JSON.stringify(kept));
      } catch {
        // nowhere to keep it: it lasts as long as the page
      }
    },
  };
}

/** Where the choice of sound and of less motion is kept. */
export function createSettingsStore(storage) {
  return createStore(storage, SETTINGS_KEY, readSettings);
}
