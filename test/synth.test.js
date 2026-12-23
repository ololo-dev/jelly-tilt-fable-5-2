import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HIT_AT, INSTRUMENTS } from '../src/sound/instruments.js';
import { makeSynth } from '../src/sound/synth.js';
import { fakeAudioContext, reaches } from './helpers/fakeAudio.js';

function played(note) {
  const ctx = fakeAudioContext();
  const synth = makeSynth(ctx);
  const out = ctx.createGain();
  const before = ctx.made.length;
  synth.play(out, note);
  return { ctx, out, made: ctx.made.slice(before) };
}

const NOTE = { sound: 'pluck', frequency: 440, at: 2, length: 0.5, gain: 0.2 };
const envelopeOf = (made) => made.find((node) => node.kind === 'gain' && node.gain.events.length > 0);

test('a note is its oscillators, begun at its moment and stopped when it has died away', () => {
  const { made, out } = played(NOTE);
  const oscillators = made.filter((node) => node.kind === 'oscillator');
  assert.equal(oscillators.length, INSTRUMENTS.pluck.partials.length);
  for (const oscillator of oscillators) {
    assert.equal(oscillator.type, 'triangle');
    assert.equal(oscillator.startedAt, 2);
    assert.ok(oscillator.stoppedAt > 2.5 && oscillator.stoppedAt < 3.2, 'stopped after the release, and not left running');
    assert.ok(reaches(oscillator, out), 'and heard where it was sent');
  }
  assert.deepEqual(oscillators.map((oscillator) => oscillator.frequency.events[0].value), [440, 880]);
});

test('every note begins at nothing and ends at nothing: no click', () => {
  for (const sound of Object.keys(INSTRUMENTS)) {
    const { made } = played({ ...NOTE, sound, frequency: sound === 'tick' ? null : 330 });
    const events = envelopeOf(made).gain.events;
    assert.deepEqual(events[0], { kind: 'setValueAtTime', value: 0, time: 2 }, `${sound} begins silent`);
    assert.equal(events[1].kind, 'linearRampToValueAtTime');
    assert.ok(Math.abs(events[1].value - 0.2) < 1e-12 && events[1].time > 2, `${sound} rises to its loudness`);
    const last = events.at(-1);
    assert.equal(last.kind, 'setTargetAtTime');
    assert.equal(last.value, 0, `${sound} dies away`);
    assert.ok(last.time >= 2.5 - 1e-9, 'after the note has ended');
    const sources = made.filter((node) => node.kind === 'oscillator' || node.kind === 'hiss');
    assert.ok(sources.length > 0);
    assert.ok(sources.every((source) => source.stoppedAt > last.time + 3 * last.constant), `${sound} is stopped only when it can no longer be heard`);
  }
});

test('a note shorter than its attack still rises before it falls', () => {
  const { made } = played({ ...NOTE, sound: 'soft', length: 0.01 });
  const events = envelopeOf(made).gain.events;
  assert.ok(events.at(-1).time >= events[1].time);
});

test('a hit is a stretch of hiss through its filter; a drum is a pitch that drops', () => {
  const tick = played({ sound: 'tick', frequency: null, at: 1, length: 0.03, gain: 0.1 });
  const hiss = tick.made.find((node) => node.kind === 'hiss');
  assert.ok(hiss.loop && hiss.buffer && hiss.startedAt === 1);
  const filter = tick.made.find((node) => node.kind === 'filter');
  assert.equal(filter.type, 'highpass');
  assert.equal(filter.frequency.value, INSTRUMENTS.tick.cutoff);
  assert.equal(tick.made.filter((node) => node.kind === 'oscillator').length, 0);
  const thump = played({ sound: 'thump', frequency: null, at: 1, length: 0.1, gain: 0.2 });
  const pitch = thump.made.find((node) => node.kind === 'oscillator').frequency.events;
  assert.ok(pitch[0].value > 2 * HIT_AT, 'begins high');
  assert.deepEqual(pitch[1], { kind: 'exponentialRampToValueAtTime', value: HIT_AT, time: 1 + INSTRUMENTS.thump.glide[1] });
});

test('a note can slide to another pitch by its end', () => {
  const { made } = played({ sound: 'sigh', frequency: 400, to: 200, at: 0, length: 0.5, gain: 0.2 });
  const pitch = made.find((node) => node.kind === 'oscillator').frequency.events;
  assert.deepEqual(pitch.at(-1), { kind: 'exponentialRampToValueAtTime', value: 200, time: 0.5 });
});

test('the hiss is the same on every visit, and never louder than full', () => {
  const data = (ctx) => makeSynth(ctx).hiss.getChannelData(0);
  const a = data(fakeAudioContext());
  const b = data(fakeAudioContext());
  assert.deepEqual(a, b);
  assert.ok(a.every((sample) => sample >= -1 && sample <= 1));
  assert.ok(new Set(a.slice(0, 200)).size > 150, 'and it is noise, not a tone');
});

test('a sound nobody could hear, or that the synth does not know, makes no nodes', () => {
  assert.equal(played({ ...NOTE, gain: 0 }).made.length, 0);
  assert.equal(played({ ...NOTE, sound: 'kazoo' }).made.length, 0);
});
