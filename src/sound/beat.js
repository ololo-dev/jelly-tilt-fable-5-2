// What sounds in one beat: every note of the tune that begins in it, as the
// sounds to be made. The melody is played whole, or, after a split, burst into
// short notes with an echo an octave up. No audio, no clock.

import { frequencyOf } from './notes.js';

/** How long a single's note is, and its echo, in steps of its voice; how loud the echo is. */
const SINGLES = { length: 0.45, echoAfter: 0.5, echoLength: 0.4, echoGain: 0.5 };

// One note of the tune, as the beats and pitches that sound: whole, or burst into a short note and its echo.
function partsOf(note, style, step) {
  if (style !== 'singles') return [{ after: 0, length: note.length, up: 0, gain: 1 }];
  return [
    { after: 0, length: step * SINGLES.length, up: 0, gain: 1 },
    { after: step * SINGLES.echoAfter, length: step * SINGLES.echoLength, up: 12, gain: SINGLES.echoGain },
  ];
}

export function soundingsOf({ voice, note }, style, at, seconds) {
  const parts = partsOf(note, voice.layer === 'lead' ? style : 'whole', voice.step);
  const pitches = note.pitches.length ? note.pitches : [null];
  return parts.flatMap((part) => pitches.map((pitch) => ({
    sound: voice.sound,
    frequency: pitch === null ? null : frequencyOf(pitch + part.up),
    at: at + (note.start % 1 + part.after) * seconds,
    length: part.length * seconds,
    gain: voice.level * part.gain,
  })));
}
