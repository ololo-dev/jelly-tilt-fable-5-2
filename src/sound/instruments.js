// How each sound is made: plain numbers for the synth. A pitched sound is a few
// oscillators (`partials`: how many times the note's frequency, how loud) under
// one envelope; a noise is hiss through a filter. The envelope rises in `attack`
// seconds, falls towards `hold` (a share of the peak) with the time `fall`, and
// dies away in `release` after the note has ended.

/**
 * @typedef {object} Instrument
 * @property {'sine' | 'triangle' | 'square' | 'sawtooth'} [wave]
 * @property {[number, number][]} [partials]
 * @property {boolean} [noise]
 * @property {number} attack
 * @property {number} fall
 * @property {number} hold
 * @property {number} release
 * @property {'lowpass' | 'highpass' | 'bandpass'} [filter]
 * @property {number} [cutoff]  Hz
 * @property {[number, number]} [glide]  begins this many times too high, comes down in so many seconds
 */

/** @type {Record<string, Instrument>} */
export const INSTRUMENTS = {
  // The tunes' voices.
  pluck: { wave: 'triangle', partials: [[1, 1], [2, 0.22]], attack: 0.004, fall: 0.22, hold: 0, release: 0.08, filter: 'lowpass', cutoff: 3200 },
  kalimba: { wave: 'sine', partials: [[1, 1], [3, 0.16], [5.4, 0.05]], attack: 0.003, fall: 0.34, hold: 0, release: 0.12 },
  reed: { wave: 'square', partials: [[1, 1]], attack: 0.035, fall: 0.25, hold: 0.7, release: 0.1, filter: 'lowpass', cutoff: 1500 },
  bell: { wave: 'sine', partials: [[1, 1], [2.01, 0.32], [4.17, 0.1]], attack: 0.002, fall: 0.8, hold: 0, release: 0.35 },
  soft: { wave: 'triangle', partials: [[1, 1], [1.006, 0.7]], attack: 0.14, fall: 0.5, hold: 0.75, release: 0.3, filter: 'lowpass', cutoff: 1200 },
  bass: { wave: 'sine', partials: [[1, 1], [2, 0.18]], attack: 0.008, fall: 0.3, hold: 0.45, release: 0.07 },
  tick: { noise: true, attack: 0.001, fall: 0.03, hold: 0, release: 0.02, filter: 'highpass', cutoff: 6500 },
  thump: { wave: 'sine', partials: [[1, 1]], attack: 0.002, fall: 0.11, hold: 0, release: 0.05, glide: [2.6, 0.06] },
  // The sounds of the play.
  puff: { noise: true, attack: 0.004, fall: 0.09, hold: 0, release: 0.06, filter: 'bandpass', cutoff: 700 },
  drop: { wave: 'sine', partials: [[1, 1], [2, 0.12]], attack: 0.003, fall: 0.1, hold: 0, release: 0.05, glide: [0.75, 0.05] },
  sigh: { wave: 'triangle', partials: [[1, 1]], attack: 0.03, fall: 0.4, hold: 0.5, release: 0.18, filter: 'lowpass', cutoff: 900 },
  spring: { wave: 'triangle', partials: [[1, 1], [2, 0.2]], attack: 0.004, fall: 0.16, hold: 0, release: 0.06, glide: [0.5, 0.09] },
};

/** A pitched sound without a pitch of its own is played here, Hz: the drum, the hiss. */
export const HIT_AT = 55;
