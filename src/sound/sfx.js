// The sounds of the play, as notes: what is heard when the world is bumped, a blob
// lands, eats, bursts, gathers, is lost or comes home, and for each star. Every
// pitch is taken from the key of the tune that is playing (its five notes that
// never clash, or its chord), so a sound is always in tune with the music. Pure:
// a sound is a list of notes for the synth, timed from the moment it is made.

import { chordToneOf, frequencyOf, stepOf } from './notes.js';

/**
 * @typedef {{sound: string, frequency: number | null, at: number, length: number, gain: number, to?: number}} SoundNote
 * at: seconds after the sound begins.
 */

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const note = (sound, pitch, gain, at = 0, length = 0.15) => ({ sound, frequency: pitch === null ? null : frequencyOf(pitch), at, length, gain });
const slide = (made, pitch) => ({ ...made, to: frequencyOf(pitch) });

/** A landing slower than this is not heard, m/s; one this much faster is as loud as it gets. */
const LANDING = { from: 0.8, range: 7 };

/** How hard a landing is, 0 to 1. */
export const hardnessOf = (speed) => clamp01((speed - LANDING.from) / LANDING.range);

/** Each kind of event as notes. @type {Record<string, (key: object, event: object, play: {eaten: number, of: number}) => SoundNote[]>} */
const SOUNDS = {
  // The world is bumped: a low drum on the tonic and a puff of dust, by the charge.
  bump(key, { power = 1, thrown = [] }) {
    const hard = power * (thrown.length ? 1 : 0.5);
    return [note('thump', stepOf(key, 0, 1), 0.14 + 0.3 * hard, 0, 0.16), note('puff', null, 0.04 + 0.1 * hard, 0, 0.1)];
  },
  // A blob lands: the fifth below, louder the harder it lands.
  land(key, { speed }) {
    const hard = hardnessOf(speed);
    if (speed < LANDING.from) return [];
    return [note('thump', stepOf(key, 3, 0), 0.07 + 0.38 * hard, 0, 0.1), note('puff', null, 0.02 + 0.14 * hard, 0, 0.08)];
  },
  // A puffball throws: a spring up to the tonic.
  bounce: (key) => [note('spring', stepOf(key, 5, 3), 0.2, 0, 0.14)],
  // A berry: one step higher for each berry eaten; the last one runs up to the top.
  eat(key, event, { eaten, of }) {
    const step = Math.max(0, eaten - 1);
    const bite = [note('bell', stepOf(key, step, 4), 0.2, 0, 0.3), note('drop', stepOf(key, step + 2, 4), 0.1, 0.06, 0.1)];
    if (eaten < of) return bite;
    return [...bite, note('bell', stepOf(key, step + 3, 4), 0.16, 0.13, 0.3), note('bell', stepOf(key, step + 5, 4), 0.18, 0.22, 0.5)];
  },
  // A split: the chord falls apart, top down.
  split: (key) => [0, 1, 2].map((i) => note('drop', chordToneOf(key, 5 - i, 4), 0.2 - 0.03 * i, 0.055 * i, 0.09)),
  // A gather: two notes run together into the tonic.
  join: (key) => [note('drop', stepOf(key, 3, 3), 0.16, 0, 0.08), note('kalimba', stepOf(key, 5, 3), 0.22, 0.07, 0.25)],
  // A blob is lost: a sigh that falls an octave.
  lost: (key) => [slide(note('sigh', chordToneOf(key, 4, 3), 0.24, 0, 0.55), chordToneOf(key, 1, 3))],
  // A thorn: a dry tick and a short low note.
  sting: (key) => [note('tick', null, 0.14, 0, 0.03), note('pluck', stepOf(key, 1, 2), 0.16, 0, 0.09)],
  // A gate sinks: a drum, and the fifth under it settling.
  open: (key) => [note('thump', stepOf(key, 0, 1), 0.22, 0, 0.2), note('sigh', stepOf(key, 3, 1), 0.12, 0.05, 0.6)],
  // A blob is home: two bright notes.
  home: (key) => [note('kalimba', chordToneOf(key, 2, 4), 0.18, 0, 0.2), note('kalimba', chordToneOf(key, 3, 4), 0.2, 0.09, 0.3)],
  // The flag, all home: the chord climbs to the tonic above.
  finish: (key) => [0, 1, 2, 3].map((i) => note('pluck', chordToneOf(key, i, 4), 0.2, 0.09 * i, i === 3 ? 0.6 : 0.16)),
};

/** The kinds of event that make a sound. */
export const HEARD = Object.keys(SOUNDS);

// A landing is worth hearing over another by its speed; of everything else the first is enough.
const louder = (a, b) => (b.speed ?? 0) > (a.speed ?? 0);

/**
 * What a picture's worth of events sounds like. Of every kind only one is heard: of
 * several landings the hardest.
 * @param {{type: string}[]} events
 * @param {ReturnType<import('./notes.js').keyOf>} key
 * @param {{eaten: number, of: number}} play
 * @returns {{name: string, notes: SoundNote[]}[]}
 */
export function soundsOf(events, key, play) {
  const kinds = new Map();
  for (const event of events) {
    if (!SOUNDS[event.type]) continue;
    const before = kinds.get(event.type);
    if (!before || louder(before, event)) kinds.set(event.type, event);
  }
  return [...kinds.values()].map((event) => ({ name: event.type, notes: SOUNDS[event.type](key, event, play) })).filter((sound) => sound.notes.length > 0);
}

/** The note of a star: the first the tonic, the second the third, the third the fifth of the chord. */
export function starSound(key, index) {
  return [note('bell', chordToneOf(key, index, 5), 0.24, 0, 0.6), note('kalimba', chordToneOf(key, index, 4), 0.12, 0, 0.3)];
}

/** How fast a blob rolls before it is heard, m/s, and the speed at which it is as loud as it gets. */
const ROLLING = { from: 0.4, full: 8, gain: 1.3, stride: 1.7 };

/**
 * The sound of rolling at a speed: a hiss that rings on a note of the key, higher
 * and louder the faster the blob rolls. Nothing when nothing rolls.
 * @returns {{gain: number, frequency: number}}
 */
export function rollOf(key, speed) {
  const pace = clamp01((speed - ROLLING.from) / (ROLLING.full - ROLLING.from));
  return { gain: ROLLING.gain * Math.sqrt(pace), frequency: frequencyOf(stepOf(key, Math.floor(speed / ROLLING.stride), 3)) };
}
