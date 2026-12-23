// Note names, pitches and keys: the arithmetic of the music. A pitch is a whole
// number of semitones (60 is the c in the middle, 69 the a of 440 Hz). Pure.

const STEPS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const MARKS = { '#': 1, b: -1 };
const NAME = /^([a-g])(#|b)?(-?\d)$/;

/** The pitch of a note written like `g4`, `f#3` or `bb2`. */
export function pitchOf(name) {
  const found = NAME.exec(name);
  if (!found) throw new Error(`not a note: ${name}`);
  const [, letter, mark, octave] = found;
  return 12 * (Number(octave) + 1) + STEPS[letter] + (MARKS[mark] ?? 0);
}

/** How fast a pitch swings, in Hz. */
export const frequencyOf = (pitch) => 440 * 2 ** ((pitch - 69) / 12);

/** The seven notes of a key, the five of them that never clash, and its chord: semitones above the tonic. */
const MODES = {
  major: { scale: [0, 2, 4, 5, 7, 9, 11], five: [0, 2, 4, 7, 9], chord: [0, 4, 7] },
  minor: { scale: [0, 2, 3, 5, 7, 8, 10], five: [0, 3, 5, 7, 10], chord: [0, 3, 7] },
};

/**
 * A key written like `G major` or `F# minor`.
 * @returns {{name: string, tonic: number, mode: 'major' | 'minor', scale: number[], five: number[], chord: number[]}}
 *   tonic: 0 (c) to 11 (b); the rest in semitones above it
 */
export function keyOf(name) {
  const [tonic, mode] = name.toLowerCase().split(' ');
  if (!MODES[mode]) throw new Error(`not a key: ${name}`);
  return { name, tonic: pitchOf(`${tonic}0`) % 12, mode, ...MODES[mode] };
}

const wrap = (n, size) => ((n % size) + size) % size;

// The nth of a row of steps above the tonic, in an octave; past the row's end it climbs into the next octave.
function climb(key, row, n, octave) {
  return 12 * (octave + 1 + Math.floor(n / row.length)) + key.tonic + row[wrap(n, row.length)];
}

/** The nth note of the key's five-note scale, counted from the tonic of an octave. Any two of them sound well together. */
export const stepOf = (key, n, octave) => climb(key, key.five, n, octave);

/** The nth note of the key's chord, counted from the tonic of an octave: tonic, third, fifth, tonic… */
export const chordToneOf = (key, n, octave) => climb(key, key.chord, n, octave);

/** Whether a pitch is one of the seven notes of the key. */
export const isInKey = (key, pitch) => key.scale.includes(wrap(pitch - key.tonic, 12));
