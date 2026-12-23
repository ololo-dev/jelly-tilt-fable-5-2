import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chordToneOf, frequencyOf, isInKey, keyOf, pitchOf, stepOf } from '../src/sound/notes.js';

test('a note name is a pitch: the a of 440 Hz, sharps, flats and octaves', () => {
  assert.equal(pitchOf('a4'), 69);
  assert.equal(pitchOf('c4'), 60);
  assert.equal(pitchOf('f#3'), 54);
  assert.equal(pitchOf('bb2'), 46);
  assert.equal(pitchOf('b2'), 47);
  assert.equal(frequencyOf(69), 440);
  assert.ok(Math.abs(frequencyOf(81) - 880) < 1e-9, 'an octave up is twice as fast');
});

test('what is not a note name is refused', () => {
  for (const wrong of ['h4', 'c', 'C4', 'c#', '4c', '', 'x']) assert.throws(() => pitchOf(wrong), /not a note/);
});

test('a key knows its tonic, its seven notes and its chord', () => {
  const g = keyOf('G major');
  assert.equal(g.tonic, 7);
  assert.equal(g.mode, 'major');
  assert.ok(['g4', 'a4', 'b4', 'c5', 'd5', 'e5', 'f#5'].every((name) => isInKey(g, pitchOf(name))));
  assert.ok(!isInKey(g, pitchOf('f4')) && !isInKey(g, pitchOf('bb3')));
  const b = keyOf('B minor');
  assert.equal(b.tonic, 11);
  assert.ok(['b3', 'c#4', 'd4', 'e4', 'f#4', 'g4', 'a4'].every((name) => isInKey(b, pitchOf(name))));
  assert.equal(keyOf('Bb major').tonic, 10);
  assert.throws(() => keyOf('G dorian'), /not a key/);
});

test('the five notes that never clash climb from the tonic through the octaves, and all lie in the key', () => {
  const d = keyOf('D minor');
  assert.equal(stepOf(d, 0, 4), pitchOf('d4'));
  assert.equal(stepOf(d, 1, 4), pitchOf('f4'));
  assert.equal(stepOf(d, 5, 4), pitchOf('d5'), 'the sixth step is the tonic an octave up');
  assert.equal(stepOf(d, -1, 4), pitchOf('c4'), 'and below the tonic it goes down');
  for (let n = -6; n < 12; n++) assert.ok(isInKey(d, stepOf(d, n, 3)));
});

test('the chord of a key is tonic, third and fifth: major or minor', () => {
  const c = keyOf('C major');
  assert.deepEqual([0, 1, 2, 3].map((n) => chordToneOf(c, n, 4)), ['c4', 'e4', 'g4', 'c5'].map(pitchOf));
  const d = keyOf('D minor');
  assert.deepEqual([0, 1, 2].map((n) => chordToneOf(d, n, 4)), ['d4', 'f4', 'a4'].map(pitchOf));
});
