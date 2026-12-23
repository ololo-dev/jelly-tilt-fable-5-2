// What the page keeps between visits, in the browser's local storage: the progress
// as one line of JSON, the player's name and the switches of the options. A browser that will not keep anything
// still plays; it only forgets.

import { cleanName } from '../board/names.js';
import { emptyProgress, readProgress } from '../rules/progress.js';

const KEY = 'dollop.progress';
const NAME_KEY = 'dollop.name';
const ASKED_KEY = 'dollop.asked';
const MOTION_KEY = 'dollop.motion';
/** Where the two switches of the sound are kept. */
const SOUND_KEYS = { music: 'dollop.music', sounds: 'dollop.sounds' };

/** @param {Storage | undefined} storage  the page's localStorage, if it has one */
export function makeStore(storage) {
  // Storage that is missing or refuses is the same as storage that is empty.
  function attempt(act, otherwise = null) {
    try {
      return act();
    } catch {
      return otherwise;
    }
  }
  return {
    /** @returns {import('../rules/progress.js').Progress} */
    load: () => attempt(() => readProgress(JSON.parse(storage.getItem(KEY))), emptyProgress()),
    save: (progress) => attempt(() => storage.setItem(KEY, JSON.stringify(progress))),
    /** Forget all progress. */
    clear: () => attempt(() => storage.removeItem(KEY)),
    /** The player's name on the tables, if one was given. @returns {string | null} */
    name: () => attempt(() => cleanName(storage.getItem(NAME_KEY))),
    setName: (name) => attempt(() => storage.setItem(NAME_KEY, name)),
    /** True once the player has been asked for a name: it is asked once. */
    wasAsked: () => attempt(() => storage.getItem(ASKED_KEY) === '1', false),
    setAsked: () => attempt(() => storage.setItem(ASKED_KEY, '1')),
    /** Whether the player chose less motion (true) or full motion (false); null when they never chose. */
    lessMotion: () => attempt(() => ({ less: true, full: false })[storage.getItem(MOTION_KEY)] ?? null),
    setLessMotion: (less) => attempt(() => storage.setItem(MOTION_KEY, less ? 'less' : 'full')),
    /** Whether the music is switched on: it is, until the player switches it off. */
    music: () => attempt(() => storage.getItem(SOUND_KEYS.music) !== 'off', true),
    /** Whether the sounds of the play are switched on: they are, until the player switches them off. */
    sounds: () => attempt(() => storage.getItem(SOUND_KEYS.sounds) !== 'off', true),
    /** Keep a switch of the sound. @param {'music' | 'sounds'} which */
    setSound: (which, on) => attempt(() => storage.setItem(SOUND_KEYS[which], on ? 'on' : 'off')),
  };
}
