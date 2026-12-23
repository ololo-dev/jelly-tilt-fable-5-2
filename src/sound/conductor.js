// The conductor counts the beats of a tune and says what sounds in each (beat.js
// turns the notes of a beat into sounds). It is asked for changes at any moment
// (another arrangement, another tune) and makes them at the next beat that has
// not been handed out yet: never in the middle of one. A tune that loops is never
// started again; another tune begins at its first bar exactly where the old one's
// next beat would have been. Pure: time is a number of seconds on whatever clock
// the caller uses.

import { soundingsOf } from './beat.js';

/**
 * A sound to be made. frequency is null for a hit.
 * @typedef {{sound: string, frequency: number | null, at: number, length: number, gain: number}} Sounding
 * @typedef {{at: number, length: number, tune: object, index: number, bar: number, fresh: boolean,
 *   arrangement: import('./arrange.js').Arrangement, notes: Sounding[]}} Beat
 * index: the beat in the loop, from 0; fresh: the tune begins with this beat.
 */

/**
 * @param {import('./tunes.js').ReadTune} tune
 * @param {number} at  when its first beat falls, seconds
 * @param {import('./arrange.js').Arrangement} arrangement
 */
export function makeConductor(tune, at, arrangement) {
  return { tune, at, index: 0, count: 0, arrangement, wanted: arrangement, next: null };
}

/** Ask for another arrangement: it begins with the next beat. */
export function ask(conductor, arrangement) {
  conductor.wanted = arrangement;
}

/** Ask for another tune: it begins with the next beat. Asking for the tune that plays changes nothing. */
export function switchTo(conductor, tune) {
  conductor.next = tune === conductor.tune ? null : tune;
}

/** Hand out the next beat: the changes that were asked for begin here. @returns {Beat} */
export function nextBeat(conductor) {
  const fresh = conductor.next !== null;
  if (fresh) {
    conductor.tune = conductor.next;
    conductor.next = null;
    conductor.index = 0;
  }
  conductor.arrangement = conductor.wanted;
  const { tune, index, arrangement, at } = conductor;
  const length = 60 / tune.tempo;
  const playing = tune.byBeat[index].filter((entry) => arrangement.layers.includes(entry.voice.layer));
  conductor.at = at + length;
  conductor.index = (index + 1) % tune.length;
  conductor.count += 1;
  return { at, length, tune, index, bar: Math.floor(index / tune.beats), fresh, arrangement, notes: playing.flatMap((entry) => soundingsOf(entry, arrangement.lead, at, length)) };
}

/** Every beat that begins before a moment and has not been handed out. @returns {Beat[]} */
export function beatsUntil(conductor, time) {
  const beats = [];
  while (conductor.at < time) beats.push(nextBeat(conductor));
  return beats;
}

/** The clock stood still or ran away: the next beat falls at `at`, the count goes on. */
export function resumeAt(conductor, at) {
  conductor.at = at;
}
