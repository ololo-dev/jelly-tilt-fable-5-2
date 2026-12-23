import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HIT_AT, INSTRUMENTS } from '../src/sound/instruments.js';
import { TUNES } from '../src/sound/tunes.js';
import { EVENTS, G, notesFor } from './helpers/keys.js';

test('every sound is either a few oscillators or a hiss through a filter', () => {
  for (const [name, instrument] of Object.entries(INSTRUMENTS)) {
    if (instrument.noise) {
      assert.ok(instrument.filter && instrument.cutoff > 0, `${name}: a hiss is shaped by its filter`);
    } else {
      assert.ok(['sine', 'triangle', 'square', 'sawtooth'].includes(instrument.wave), `${name}: a wave`);
      assert.ok(instrument.partials.length > 0 && instrument.partials.every(([ratio, level]) => ratio > 0 && level > 0 && level <= 1), `${name}: partials`);
      assert.equal(instrument.partials[0][0], 1, `${name}: the first partial is the note itself`);
    }
  }
});

test('every sound rises from nothing and dies away: no envelope is a click', () => {
  for (const [name, instrument] of Object.entries(INSTRUMENTS)) {
    assert.ok(instrument.attack >= 0.001 && instrument.attack < 0.3, `${name}: attack`);
    assert.ok(instrument.fall > 0 && instrument.release >= 0.02, `${name}: fall and release`);
    assert.ok(instrument.hold >= 0 && instrument.hold < 1, `${name}: holds less than its peak`);
  }
  assert.ok(HIT_AT > 20 && HIT_AT < 200);
});

test('a glide begins off the note and reaches it quickly', () => {
  const gliding = Object.entries(INSTRUMENTS).filter(([, instrument]) => instrument.glide);
  assert.ok(gliding.length >= 2);
  for (const [name, instrument] of gliding) {
    const [from, seconds] = instrument.glide;
    assert.ok(from > 0 && from !== 1 && seconds > 0 && seconds < 0.2, name);
  }
});

test('no sound is loud enough to drown the music, and every one is made by a sound the synth has', () => {
  const tuneVoice = Math.max(...TUNES.flatMap((tune) => tune.voices.map((voice) => voice.level)));
  for (const event of Object.values(EVENTS)) {
    for (const note of notesFor(event, G, { eaten: 5, of: 5 })) {
      assert.ok(INSTRUMENTS[note.sound], `${event.type}: ${note.sound}`);
      assert.ok(note.gain > 0 && note.gain <= 2 * tuneVoice, `${event.type}: ${note.gain}`);
      assert.ok(note.at >= 0 && note.at < 0.5 && note.length > 0 && note.length <= 0.7);
    }
  }
});
