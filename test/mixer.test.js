import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CROSSFADE, LEVELS, makeMixer } from '../src/sound/mixer.js';
import { TUNES } from '../src/sound/tunes.js';
import { fakeAudioContext, reaches } from './helpers/fakeAudio.js';

test('the music and the sounds each have a way of their own, and both end in the one compressor', () => {
  const ctx = fakeAudioContext();
  const mixer = makeMixer(ctx, { music: true, sounds: true });
  const compressor = ctx.made.find((node) => node.kind === 'compressor');
  assert.ok(reaches(mixer.deck(), compressor) && reaches(mixer.sounds, compressor));
  assert.ok(reaches(compressor, ctx.destination));
  assert.ok(!reaches(mixer.sounds, mixer.deck()) && !reaches(mixer.deck(), mixer.sounds), 'neither passes through the other');
  assert.equal(mixer.sounds.gain.value, LEVELS.sounds);
  assert.ok(LEVELS.sounds <= 1.5 * LEVELS.music, 'the sounds do not drown the music');
});

test('a way that is switched off at the start is silent from the start', () => {
  const ctx = fakeAudioContext();
  const mixer = makeMixer(ctx, { music: false, sounds: false });
  assert.equal(mixer.sounds.gain.value, 0);
  const music = ctx.made.filter((node) => node.kind === 'gain' && node.gain.value === 0);
  assert.equal(music.length, 2);
});

test('a switch moves the loudness quickly but not at once: no click', () => {
  const ctx = fakeAudioContext();
  const mixer = makeMixer(ctx, { music: true, sounds: true });
  ctx.currentTime = 3;
  mixer.turnOn('sounds', false);
  mixer.turnOn('sounds', true);
  const [off, on] = mixer.sounds.gain.events;
  assert.deepEqual([off.kind, off.value, off.time], ['setTargetAtTime', 0, 3]);
  assert.ok(off.constant > 0.005 && off.constant < 0.1);
  assert.equal(on.value, LEVELS.sounds);
});

test('a new tune gets a deck of its own while the old one fades, in less than a beat', () => {
  const ctx = fakeAudioContext();
  const mixer = makeMixer(ctx, { music: true, sounds: true });
  const old = mixer.deck();
  mixer.turn(5);
  const fresh = mixer.deck();
  assert.notEqual(fresh, old);
  assert.deepEqual(old.gain.events, [{ kind: 'setValueAtTime', value: 1, time: 5 }, { kind: 'linearRampToValueAtTime', value: 0, time: 5 + CROSSFADE }]);
  assert.deepEqual(fresh.gain.events.at(-1), { kind: 'setValueAtTime', value: 1, time: 5 });
  assert.ok(TUNES.every((tune) => CROSSFADE < 60 / tune.tempo), 'the old deck is silent before it could be needed again');
  mixer.turn(9);
  assert.equal(mixer.deck(), old, 'two decks are enough');
  assert.deepEqual(old.gain.events.at(-1), { kind: 'setValueAtTime', value: 1, time: 9 });
});

test('the music can be muffled and cleared from a moment on, by a filter that glides', () => {
  const ctx = fakeAudioContext();
  const mixer = makeMixer(ctx, { music: true, sounds: true });
  const filter = ctx.made.find((node) => node.kind === 'filter');
  assert.ok(reaches(mixer.deck(), filter) && !reaches(mixer.sounds, filter), 'only the music passes through it');
  mixer.muffle(true, 2);
  mixer.muffle(false, 4);
  const [shut, open] = filter.frequency.events;
  assert.ok(shut.value < 1000 && shut.time === 2 && open.value > 10000 && open.time === 4);
  assert.ok(shut.constant > 0 && open.constant > shut.constant, 'it clears more slowly than it shuts');
});

test('each way is measured alone', () => {
  const ctx = fakeAudioContext();
  const mixer = makeMixer(ctx, { music: true, sounds: true });
  assert.deepEqual(mixer.heard(), { music: 0, sounds: 0 });
  ctx.level = 0.5;
  assert.deepEqual(mixer.heard(), { music: 0.5, sounds: 0.5 });
});
