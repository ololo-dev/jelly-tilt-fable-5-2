// The tunes, and how a tune's plain data is read. A tune is a loop of whole bars.
// Each voice writes its bars as steps of equal length, `steps` to a beat:
//   g4        a note begins          c4+e4+g4   several begin together
//   -         the note before goes on            .   silence
//   x         a hit of a sound without a pitch
// A note may be held across a bar line, but never across the end of the loop:
// the loop begins again with nothing left over from its end.

import { pitchOf } from './notes.js';
import heights from './tunes/heights.js';
import map from './tunes/map.js';
import meadow from './tunes/meadow.js';
import thicket from './tunes/thicket.js';

/**
 * A note of a voice. start and length in beats from the top of the loop; pitches
 * are empty for a hit.
 * @typedef {{start: number, length: number, pitches: number[]}} TuneNote
 * @typedef {{name: string, layer: string, sound: string, level: number, step: number, notes: TuneNote[]}} ReadVoice
 * step: the length of one written step, in beats.
 * @typedef {{name: string, for: string, key: string, tempo: number, beats: number, bars: number,
 *   length: number, voices: ReadVoice[], byBeat: {voice: ReadVoice, note: TuneNote}[][]}} ReadTune
 */

const HIT = 'x';
const HOLD = '-';
const REST = '.';

function stepsOf(tune, voice) {
  if (voice.bars.length !== tune.bars) throw new Error(`${tune.name}, ${voice.name}: ${voice.bars.length} bars, not ${tune.bars}`);
  const inBar = tune.beats * voice.steps;
  return voice.bars.flatMap((bar, i) => {
    const steps = bar.trim().split(/\s+/);
    if (steps.length !== inBar) throw new Error(`${tune.name}, ${voice.name}, bar ${i + 1}: ${steps.length} steps, not ${inBar}`);
    return steps;
  });
}

const pitchesOf = (step) => (step === HIT ? [] : step.split('+').map(pitchOf));

/** The notes of one voice, in beats from the top of the loop. Throws on bars that are not whole. */
export function readVoice(tune, voice) {
  const notes = [];
  let held = null;
  stepsOf(tune, voice).forEach((step, i) => {
    if (step === HOLD) {
      if (!held) throw new Error(`${tune.name}, ${voice.name}, step ${i + 1}: nothing to hold`);
      held.length += 1 / voice.steps;
    } else if (step === REST) {
      held = null;
    } else {
      held = { start: i / voice.steps, length: 1 / voice.steps, pitches: pitchesOf(step) };
      notes.push(held);
    }
  });
  return notes;
}

/** Read a tune's data: every voice as notes, and for every beat of the loop the notes that begin in it. */
export function readTune(tune) {
  const length = tune.bars * tune.beats;
  const voices = tune.voices.map((voice) => ({ name: voice.name, layer: voice.layer, sound: voice.sound, level: voice.level, step: 1 / voice.steps, notes: readVoice(tune, voice) }));
  const byBeat = Array.from({ length }, () => []);
  for (const voice of voices) {
    for (const note of voice.notes) byBeat[Math.floor(note.start + 1e-9)].push({ voice, note });
  }
  return { name: tune.name, for: tune.for, key: tune.key, tempo: tune.tempo, beats: tune.beats, bars: tune.bars, length, voices, byBeat };
}

/** The data of every tune, as written. */
export const TUNE_DATA = [map, meadow, thicket, heights];

/** Every tune, read. @type {ReadTune[]} */
export const TUNES = TUNE_DATA.map(readTune);

/** The tune of a region (by its name) or of the map (`map`). */
export function tuneFor(where) {
  return TUNES.find((tune) => tune.for === where) ?? TUNES[0];
}

/** What the `music:` command prints for a tune. */
export function describeTune(tune) {
  const notes = tune.voices.reduce((sum, voice) => sum + voice.notes.reduce((n, note) => n + Math.max(1, note.pitches.length), 0), 0);
  return { tune: tune.name, for: tune.for, tempo: tune.tempo, key: tune.key, bars: tune.bars, voices: tune.voices.length, notes };
}
