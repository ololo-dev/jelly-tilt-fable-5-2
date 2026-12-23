import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrangementOf } from '../src/sound/arrange.js';
import { beatsUntil, makeConductor } from '../src/sound/conductor.js';
import { readTune } from '../src/sound/tunes.js';
import { BASE, BEAT, REST, meadow } from './helpers/conducting.js';

test('after a split the melody is short notes, each with an echo an octave up; the other voices are untouched', () => {
  const singles = arrangementOf({ ...REST, mass: 3, eaten: 2, blobs: 3 });
  const whole = arrangementOf({ ...REST, mass: 3, eaten: 2 });
  const notesOf = (arrangement, sound) => {
    const conductor = makeConductor(meadow, 0, arrangement);
    return beatsUntil(conductor, 8 * BEAT - 1e-6).flatMap((beat) => beat.notes).filter((note) => note.sound === sound);
  };
  const melody = notesOf(whole, 'pluck');
  const burst = notesOf(singles, 'pluck');
  assert.equal(burst.length, 2 * melody.length);
  const first = burst.filter((note) => Math.abs(note.at - melody[0].at) < 1e-9)[0];
  const echo = burst.find((note) => Math.abs(note.frequency - 2 * melody[0].frequency) < 1e-6);
  assert.ok(first.length < melody[0].length && first.length < 0.5 * BEAT);
  assert.ok(echo.at > first.at && echo.at < first.at + BEAT && echo.gain < first.gain);
  assert.deepEqual(notesOf(singles, 'bass'), notesOf(whole, 'bass'));
});

test('a note that begins between beats sounds at its own moment', () => {
  const tune = readTune({ name: 'Off', for: 'map', key: 'C major', tempo: 60, beats: 2, bars: 1, voices: [{ name: 'v', layer: 'lead', sound: 'pluck', steps: 4, level: 0.2, bars: ['c4 . . d4 . e4 - -'] }] });
  const conductor = makeConductor(tune, 0, BASE);
  const notes = beatsUntil(conductor, 1.99).flatMap((beat) => beat.notes);
  assert.deepEqual(notes.map((note) => [note.at, note.length]), [[0, 0.25], [0.75, 0.25], [1.25, 0.75]]);
});
