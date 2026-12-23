import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frequencyOf, isInKey, keyOf } from '../src/sound/notes.js';
import { HEARD, hardnessOf, rollOf, soundsOf, starSound } from '../src/sound/sfx.js';
import { TUNES } from '../src/sound/tunes.js';
import { EVENTS, G, PLAY, notesFor } from './helpers/keys.js';

const KEYS = TUNES.map((tune) => keyOf(tune.key));

const pitchOfFrequency = (frequency) => Math.round(69 + 12 * Math.log2(frequency / 440));

const loudest = (notes) => Math.max(...notes.map((note) => note.gain));

test('the bump, a landing, a berry, a split, a gather, a lost blob and the flag each have a sound', () => {
  for (const kind of ['bump', 'land', 'eat', 'split', 'join', 'lost', 'home', 'finish']) {
    assert.ok(HEARD.includes(kind));
    const sounds = soundsOf([EVENTS[kind]], G, PLAY);
    assert.equal(sounds.length, 1);
    assert.equal(sounds[0].name, kind);
    assert.ok(sounds[0].notes.length > 0, `${kind} is heard`);
  }
  const shapes = Object.keys(EVENTS).map((kind) => JSON.stringify(notesFor(EVENTS[kind]).map((note) => [note.sound, note.frequency && pitchOfFrequency(note.frequency), note.at])));
  assert.equal(new Set(shapes).size, shapes.length, 'and no two events sound alike');
});

// Every pitched note of a list lies exactly on a note of the key, and so does where it slides to.
function checkInTune(notes, key, what) {
  for (const note of notes.filter((one) => one.frequency !== null)) {
    assert.ok(isInKey(key, pitchOfFrequency(note.frequency)), `${what} in ${key.name}`);
    assert.ok(Math.abs(note.frequency - frequencyOf(pitchOfFrequency(note.frequency))) < 1e-6, 'and exactly on it');
    assert.ok(isInKey(key, pitchOfFrequency(note.to ?? note.frequency)), `${what} slides to a note of ${key.name}`);
  }
}

test('every pitch of every sound is a note of the key of the tune that plays: in tune with the music', () => {
  const cases = KEYS.flatMap((key) => Object.values(EVENTS).flatMap((event) => [1, 3, 5].map((eaten) => ({ key, event, eaten }))));
  for (const { key, event, eaten } of cases) checkInTune(notesFor(event, key, { eaten, of: 5 }), key, event.type);
  for (const key of KEYS) {
    for (const star of [0, 1, 2]) checkInTune(starSound(key, star), key, 'a star');
    for (let speed = 0; speed < 14; speed += 0.5) assert.ok(isInKey(key, pitchOfFrequency(rollOf(key, speed).frequency)), 'the rolling rings on a note of the key');
  }
});

test('the sounds move to the key of another tune with the tune', () => {
  const inG = notesFor(EVENTS.eat, keyOf('G major')).map((note) => note.frequency);
  const inD = notesFor(EVENTS.eat, keyOf('D minor')).map((note) => note.frequency);
  assert.notDeepEqual(inG, inD);
});

test('a landing is louder the harder it is, and a touch-down is not heard at all', () => {
  assert.deepEqual(notesFor({ type: 'land', speed: 0.5 }), []);
  const gains = [1, 2, 4, 6, 8].map((speed) => loudest(notesFor({ type: 'land', speed })));
  for (let i = 1; i < gains.length; i++) assert.ok(gains[i] > gains[i - 1], `harder is louder: ${gains.join(' ')}`);
  assert.equal(loudest(notesFor({ type: 'land', speed: 30 })), loudest(notesFor({ type: 'land', speed: 12 })), 'up to a limit');
  assert.equal(hardnessOf(0), 0);
  assert.equal(hardnessOf(100), 1);
});

test('of several landings in one picture only the hardest is heard, and each other kind once', () => {
  const events = [{ type: 'land', speed: 2 }, { type: 'land', speed: 7 }, { type: 'land', speed: 3 }, EVENTS.eat, EVENTS.eat, { type: 'startover' }];
  const sounds = soundsOf(events, G, PLAY);
  assert.deepEqual(sounds.map((sound) => sound.name), ['land', 'eat']);
  assert.equal(loudest(sounds[0].notes), loudest(notesFor({ type: 'land', speed: 7 })));
});

test('a full bump is louder than a small one, and a bump that throws nothing is softer', () => {
  const full = loudest(notesFor({ type: 'bump', power: 1, thrown: [1] }));
  assert.ok(full > loudest(notesFor({ type: 'bump', power: 0.3, thrown: [1] })));
  assert.ok(full > loudest(notesFor({ type: 'bump', power: 1, thrown: [] })));
});

test('each berry sounds a step higher than the one before, and the last one runs up', () => {
  const first = (eaten) => notesFor(EVENTS.eat, G, { eaten, of: 5 })[0].frequency;
  for (let eaten = 2; eaten <= 5; eaten++) assert.ok(first(eaten) > first(eaten - 1));
  assert.ok(notesFor(EVENTS.eat, G, { eaten: 5, of: 5 }).length > notesFor(EVENTS.eat, G, { eaten: 4, of: 5 }).length);
});

test('a split falls apart downwards, a gather runs up into the tonic, a lost blob sighs down', () => {
  const split = notesFor(EVENTS.split).map((note) => note.frequency);
  assert.ok(split.length === 3 && split[0] > split[1] && split[1] > split[2]);
  const join = notesFor(EVENTS.join);
  assert.ok(join[1].frequency > join[0].frequency && join[1].at > join[0].at);
  assert.equal(pitchOfFrequency(join[1].frequency) % 12, G.tonic);
  const [sigh] = notesFor(EVENTS.lost);
  assert.ok(sigh.to < sigh.frequency);
});

test('each star has a note of its own: tonic, third and fifth, one above the other', () => {
  const notes = [0, 1, 2].map((star) => starSound(G, star)[0].frequency);
  assert.ok(notes[0] < notes[1] && notes[1] < notes[2]);
  assert.deepEqual(notes.map((frequency) => (pitchOfFrequency(frequency) - G.tonic) % 12), [0, 4, 7]);
  const minor = [0, 1, 2].map((star) => (pitchOfFrequency(starSound(keyOf('B minor'), star)[0].frequency) - 11) % 12);
  assert.deepEqual(minor, [0, 3, 7]);
});

test('the rolling follows the speed: silent at rest, louder and higher the faster, never loud', () => {
  assert.equal(rollOf(G, 0).gain, 0);
  assert.equal(rollOf(G, 0.3).gain, 0);
  const speeds = [1, 2, 4, 6, 8];
  const rolls = speeds.map((speed) => rollOf(G, speed));
  for (let i = 1; i < rolls.length; i++) {
    assert.ok(rolls[i].gain > rolls[i - 1].gain, 'louder');
    assert.ok(rolls[i].frequency >= rolls[i - 1].frequency, 'never lower');
  }
  assert.ok(rolls.at(-1).frequency > rolls[0].frequency);
  assert.equal(rollOf(G, 50).gain, rollOf(G, 8).gain);
});
