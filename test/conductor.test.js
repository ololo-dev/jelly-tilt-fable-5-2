import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrangementOf, mapArrangement } from '../src/sound/arrange.js';
import { ask, beatsUntil, makeConductor, nextBeat, resumeAt, switchTo } from '../src/sound/conductor.js';
import { frequencyOf, pitchOf } from '../src/sound/notes.js';
import { TUNES } from '../src/sound/tunes.js';
import { BASE, BEAT, REST, map, meadow } from './helpers/conducting.js';

const GROWN = arrangementOf({ ...REST, mass: 2, eaten: 1 });

const soundsIn = (beat) => new Set(beat.notes.map((note) => note.sound));

test('the beats follow one another at the tempo of the tune, each with the notes that begin in it', () => {
  const conductor = makeConductor(meadow, 10, BASE);
  const beats = beatsUntil(conductor, 10 + 4 * BEAT - 1e-6);
  assert.equal(beats.length, 4);
  beats.forEach((beat, i) => {
    assert.ok(Math.abs(beat.at - (10 + i * BEAT)) < 1e-9);
    assert.equal(beat.index, i);
    assert.equal(beat.bar, 0);
    for (const note of beat.notes) assert.ok(note.at >= beat.at - 1e-9 && note.at < beat.at + beat.length, 'a note begins inside its beat');
  });
  assert.ok(beats[0].notes.some((note) => Math.abs(note.frequency - frequencyOf(pitchOf('d5'))) < 1e-9), 'the first note of the melody');
  assert.deepEqual(beatsUntil(conductor, 10 + 4 * BEAT - 1e-6), [], 'no beat is handed out twice');
});

test('a change that is asked for waits for the next beat: never in the middle of one', () => {
  const conductor = makeConductor(meadow, 0, BASE);
  const first = beatsUntil(conductor, 0.3 * BEAT);
  assert.equal(first.length, 1);
  // Asked for in the middle of the first beat, while its notes are already on their way.
  ask(conductor, GROWN);
  assert.equal(first[0].arrangement, BASE, 'the beat that is playing is not touched');
  assert.ok(!soundsIn(first[0]).has('tick') && !soundsIn(first[0]).has('thump'));
  const second = nextBeat(conductor);
  assert.equal(second.arrangement, GROWN);
  assert.ok(Math.abs(second.at - BEAT) < 1e-9, 'the change falls exactly on the beat');
  assert.ok(soundsIn(second).has('thump') || soundsIn(nextBeat(conductor)).has('thump'), 'the drum is in from there');
  for (const note of second.notes.filter((one) => one.sound === 'tick')) assert.ok(note.at >= BEAT - 1e-9, 'none of the new voice before the beat');
});

test('asked for twice before a beat, only the last wish counts; asked for nothing, nothing changes', () => {
  const conductor = makeConductor(meadow, 0, BASE);
  nextBeat(conductor);
  ask(conductor, GROWN);
  ask(conductor, BASE);
  assert.equal(nextBeat(conductor).arrangement, BASE);
  assert.equal(nextBeat(conductor).arrangement, BASE);
});

test('the loop goes round without a seam: after its last beat comes its first, in time, and it is never begun again', () => {
  const conductor = makeConductor(meadow, 0, BASE);
  const beats = beatsUntil(conductor, (2 * meadow.length + 0.5) * BEAT);
  assert.equal(beats.length, 2 * meadow.length + 1);
  beats.forEach((beat, i) => {
    assert.equal(beat.index, i % meadow.length);
    assert.ok(Math.abs(beat.at - i * BEAT) < 1e-6, 'every beat as long as every other, also across the end of the loop');
    assert.equal(beat.fresh, false);
  });
  const again = beats[meadow.length];
  assert.deepEqual(again.notes.map((note) => [note.sound, note.frequency, note.length]), beats[0].notes.map((note) => [note.sound, note.frequency, note.length]));
});

test('a change of arrangement does not move the tune: the same beat of the same bar comes next', () => {
  const plain = makeConductor(meadow, 0, BASE);
  const changing = makeConductor(meadow, 0, BASE);
  for (let i = 0; i < 40; i++) {
    if (i % 3 === 0) ask(changing, i % 2 ? GROWN : BASE);
    const a = nextBeat(plain);
    const b = nextBeat(changing);
    assert.equal(b.index, a.index);
    assert.equal(b.at, a.at);
    assert.equal(b.fresh, false);
  }
});

test('another tune begins with the next beat, at its first bar, exactly where the old beat ends', () => {
  const conductor = makeConductor(map, 0, mapArrangement(1));
  const mapBeat = 60 / map.tempo;
  beatsUntil(conductor, 2.5 * mapBeat);
  switchTo(conductor, meadow);
  ask(conductor, BASE);
  assert.equal(conductor.tune, map, 'not before the beat');
  const first = nextBeat(conductor);
  assert.equal(first.tune, meadow);
  assert.equal(first.fresh, true);
  assert.equal(first.index, 0);
  assert.ok(Math.abs(first.at - 3 * mapBeat) < 1e-9, 'no gap: the new tune begins where the next beat of the old one would have');
  const second = nextBeat(conductor);
  assert.ok(Math.abs(second.at - (3 * mapBeat + BEAT)) < 1e-9, 'and goes on at its own tempo');
  assert.equal(second.fresh, false);
});

test('asking for the tune that plays does not start it again', () => {
  const conductor = makeConductor(meadow, 0, BASE);
  beatsUntil(conductor, 5.5 * BEAT);
  switchTo(conductor, meadow);
  const beat = nextBeat(conductor);
  assert.equal(beat.index, 6);
  assert.equal(beat.fresh, false);
  // A wish for another tune that is taken back before the beat changes nothing either.
  switchTo(conductor, map);
  switchTo(conductor, meadow);
  assert.equal(nextBeat(conductor).index, 7);
});

test('only the voices of the arrangement sound', () => {
  const all = arrangementOf({ ...REST, mass: 6, eaten: 5 });
  const count = (arrangement) => {
    const conductor = makeConductor(meadow, 0, arrangement);
    return beatsUntil(conductor, meadow.length * BEAT - 1e-6).flatMap((beat) => beat.notes).length;
  };
  const inAir = arrangementOf({ ...REST, air: true });
  assert.ok(count(inAir) < count(BASE) && count(BASE) < count(GROWN) && count(GROWN) < count(all));
  const conductor = makeConductor(meadow, 0, inAir);
  const low = beatsUntil(conductor, meadow.length * BEAT - 1e-6).flatMap((beat) => beat.notes).filter((note) => note.sound === 'bass');
  assert.equal(low.length, 0, 'no bass while the blob is in the air');
});

test('a clock that stood still does not owe the beats it missed: the count goes on from a new moment', () => {
  const conductor = makeConductor(meadow, 0, BASE);
  beatsUntil(conductor, 2.5 * BEAT);
  resumeAt(conductor, 100);
  const beat = nextBeat(conductor);
  assert.equal(beat.at, 100);
  assert.equal(beat.index, 3);
});

test('every tune can be conducted round its loop: a voice is as loud as its data says', () => {
  for (const tune of TUNES) {
    const everything = { layers: ['pad', 'bass', 'lead', 'beat', 'counter', 'sparkle'], lead: 'whole', muffled: false, name: 'all' };
    const conductor = makeConductor(tune, 0, everything);
    const notes = beatsUntil(conductor, tune.length * 60 / tune.tempo - 1e-6).flatMap((beat) => beat.notes);
    const written = tune.voices.reduce((sum, voice) => sum + voice.notes.reduce((n, note) => n + Math.max(1, note.pitches.length), 0), 0);
    assert.equal(notes.length, written, `${tune.name}: every note of the loop sounds once`);
    assert.ok(notes.every((note) => note.gain > 0 && note.gain <= 0.3 && note.length > 0));
  }
});
