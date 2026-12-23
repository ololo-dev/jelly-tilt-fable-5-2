import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LAYERS } from '../src/sound/arrange.js';
import { INSTRUMENTS } from '../src/sound/instruments.js';
import { isInKey, keyOf } from '../src/sound/notes.js';
import { TUNES, TUNE_DATA, readTune, readVoice, tuneFor } from '../src/sound/tunes.js';
import { REGIONS } from '../src/view/regions.js';

const leadOf = (tune) => tune.voices.find((voice) => voice.layer === 'lead');

test('there is a tune for the map and one for every region, each with a name of its own', () => {
  assert.ok(TUNES.length >= 4);
  for (const where of ['map', ...REGIONS.map((region) => region.name)]) {
    assert.equal(tuneFor(where).for, where, `a tune for ${where}`);
  }
  assert.equal(new Set(TUNES.map((tune) => tune.name)).size, TUNES.length);
  assert.equal(new Set(TUNES.map((tune) => tune.for)).size, TUNES.length);
});

test('each tune has its own key, its own tempo and its own melody', () => {
  assert.equal(new Set(TUNES.map((tune) => tune.key)).size, TUNES.length);
  assert.equal(new Set(TUNES.map((tune) => tune.tempo)).size, TUNES.length);
  const melodies = TUNES.map((tune) => leadOf(tune).notes.map((note) => `${note.start}:${note.pitches.map((pitch) => pitch % 12)}`).join(' '));
  assert.equal(new Set(melodies).size, TUNES.length);
  for (const tune of TUNES) {
    assert.ok(tune.tempo >= 60 && tune.tempo <= 160, `${tune.name}: a tempo a blob can roll to`);
    assert.doesNotThrow(() => keyOf(tune.key));
  }
});

test('a tune is plain data: names, numbers and bars written as text, nothing that runs', () => {
  for (const tune of TUNE_DATA) {
    assert.deepEqual(JSON.parse(JSON.stringify(tune)), tune, `${tune.name} survives being written down`);
    for (const voice of tune.voices) assert.ok(voice.bars.every((bar) => typeof bar === 'string'));
  }
});

test('every voice of every tune is whole bars: as many bars as the tune, every bar full', () => {
  for (const tune of TUNE_DATA) {
    for (const voice of tune.voices) {
      assert.equal(voice.bars.length, tune.bars, `${tune.name}, ${voice.name}: bars`);
      for (const bar of voice.bars) assert.equal(bar.trim().split(/\s+/).length, tune.beats * voice.steps, `${tune.name}, ${voice.name}: "${bar}"`);
    }
  }
});

test('every note lies inside the loop: none begins before it, none is held past its end', () => {
  for (const tune of TUNES) {
    assert.equal(tune.length, tune.bars * tune.beats);
    for (const voice of tune.voices) {
      assert.ok(voice.notes.length > 0, `${tune.name}, ${voice.name} plays`);
      for (const note of voice.notes) {
        assert.ok(note.start >= 0 && note.length > 0, `${tune.name}, ${voice.name}: begins inside`);
        assert.ok(note.start + note.length <= tune.length + 1e-9, `${tune.name}, ${voice.name}: ends inside`);
      }
    }
  }
});

test('the loop has no seam: the notes of a voice never overlap, and every beat of the loop is found again', () => {
  for (const tune of TUNES) {
    for (const voice of tune.voices) {
      voice.notes.forEach((note, i) => {
        const next = voice.notes[i + 1];
        if (next) assert.ok(note.start + note.length <= next.start + 1e-9, `${tune.name}, ${voice.name}: one note at a time`);
      });
    }
    const byBeat = tune.byBeat.flat().length;
    assert.equal(byBeat, tune.voices.reduce((sum, voice) => sum + voice.notes.length, 0), `${tune.name}: every note begins in one beat of the loop`);
    assert.ok(tune.byBeat[0].length > 0 && tune.byBeat.at(-1).length > 0, `${tune.name}: sound on the first beat and on the last`);
  }
});

test('the melodies stay in their key, but for a leading note here and there', () => {
  for (const tune of TUNES) {
    const key = keyOf(tune.key);
    const pitches = tune.voices.flatMap((voice) => voice.notes.flatMap((note) => note.pitches));
    const outside = pitches.filter((pitch) => !isInKey(key, pitch));
    assert.ok(outside.length <= pitches.length * 0.08, `${tune.name}: ${outside.length} of ${pitches.length} notes outside ${tune.key}`);
  }
});

test('every voice lies in a layer the arrangement knows and is played by a sound the synth has', () => {
  for (const tune of TUNES) {
    for (const voice of tune.voices) {
      assert.ok(LAYERS.includes(voice.layer), `${tune.name}, ${voice.name}: ${voice.layer}`);
      assert.ok(INSTRUMENTS[voice.sound], `${tune.name}, ${voice.name}: ${voice.sound}`);
      assert.ok(voice.level > 0 && voice.level <= 0.3, `${tune.name}, ${voice.name}: no voice is loud alone`);
    }
    for (const layer of ['lead', 'pad', 'bass']) assert.ok(tune.voices.some((voice) => voice.layer === layer), `${tune.name} has a ${layer}`);
  }
  for (const tune of TUNES.filter((one) => one.for !== 'map')) {
    for (const layer of LAYERS) assert.ok(tune.voices.some((voice) => voice.layer === layer), `${tune.name} has a ${layer} for the play to bring in`);
  }
});

const SMALL = { name: 'Small', for: 'map', key: 'C major', tempo: 100, beats: 2, bars: 2 };

test('a voice is read as notes in beats: steps, holds, rests, chords and hits', () => {
  const notes = readVoice(SMALL, { name: 'v', steps: 2, bars: ['c4 - . e4+g4', 'x . d4 -'] });
  assert.deepEqual(notes, [
    { start: 0, length: 1, pitches: [60] },
    { start: 1.5, length: 0.5, pitches: [64, 67] },
    { start: 2, length: 0.5, pitches: [] },
    { start: 3, length: 1, pitches: [62] },
  ]);
  const held = readVoice(SMALL, { name: 'v', steps: 1, bars: ['c4 -', '- .'] });
  assert.deepEqual(held, [{ start: 0, length: 3, pitches: [60] }], 'a note may be held across a bar line');
});

test('data that is not whole bars is refused, and so is a note held over from the end of the loop', () => {
  const voice = (bars, steps = 2) => ({ name: 'v', layer: 'lead', sound: 'pluck', level: 0.2, steps, bars });
  assert.throws(() => readVoice(SMALL, voice(['c4 - . .'])), /1 bars, not 2/);
  assert.throws(() => readVoice(SMALL, voice(['c4 - . .', 'c4 - .'])), /bar 2: 3 steps, not 4/);
  assert.throws(() => readVoice(SMALL, voice(['- c4 . .', 'c4 - . .'])), /nothing to hold/, 'the loop begins with nothing left over');
  assert.throws(() => readVoice(SMALL, voice(['c4 . - .', 'c4 - . .'])), /nothing to hold/);
  assert.throws(() => readVoice(SMALL, voice(['c4 - . .', 'c4 - h9 .'])), /not a note/);
  assert.throws(() => readTune({ ...SMALL, voices: [voice(['c4 - . .', 'c4 - .'])] }), /Small, v, bar 2/);
});
