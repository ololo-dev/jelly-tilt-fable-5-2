import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeAudio } from '../src/app/audio.js';
import { makeSession } from '../src/app/session.js';
import { makeStore } from '../src/app/store.js';
import { LEVELS } from '../src/rules/levels.js';
import { giveAudio, startedBetween } from './helpers/fakeAudio.js';
import { fakeStorage } from './helpers/fakeBoard.js';
import { fakeWindow } from './helpers/fakePage.js';

function setup(kept = {}, withAudio = true) {
  const window = fakeWindow();
  const contexts = withAudio ? giveAudio(window) : [];
  const storage = fakeStorage(kept);
  const audio = makeAudio(window, makeStore(storage));
  const el = (id) => window.document.getElementById(id);
  /** Let the audio's clock run, a picture at a time. */
  const run = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      contexts[0]?.pass(1 / 60);
      audio.frame();
    }
  };
  return { window, contexts, storage, audio, el, run };
}

const REST = { left: false, right: false, split: false, gather: false };

test('nothing is heard before the first touch or key: no audio is even made, and the page says that sound waits', () => {
  const { window, contexts, audio, el, run } = setup();
  audio.onMap(1);
  run(2);
  assert.equal(contexts.length, 0);
  assert.equal(audio.snapshot().state, 'waiting');
  assert.equal(window.document.body.dataset.sound, 'waiting');
  assert.match(el('sound-note').textContent, /first touch or key/);
  assert.match(el('sound-chip').textContent, /first touch or key/);
});

test('the first key or touch makes the audio and the tune of the place begins; a second makes no second audio', () => {
  for (const gesture of ['keydown', 'pointerdown']) {
    const { window, contexts, audio, el, run } = setup();
    audio.onMap(1);
    window.fire(gesture, { code: 'ArrowRight' });
    assert.equal(contexts.length, 1);
    assert.equal(window.document.body.dataset.sound, 'on');
    assert.equal(el('sound-note').textContent, 'Music and sounds are on.');
    run(1);
    assert.equal(audio.snapshot().tune, 'Where To, Dollop?');
    assert.ok(startedBetween(contexts[0], 0, 1).some((node) => node.kind === 'oscillator'), 'music sounds');
    window.fire('keydown', { code: 'KeyA' });
    window.fire('pointerup');
    assert.equal(contexts.length, 1);
  }
});

test('a browser that held the audio back at the first touch is asked again at the next', () => {
  const { window, contexts } = setup();
  window.fire('pointerdown');
  contexts[0].state = 'suspended';
  window.fire('pointerup');
  assert.equal(contexts[0].state, 'running');
});

test('each region has its tune; the level of another region changes it, a level of the same region does not', () => {
  const { window, audio, run } = setup();
  window.fire('keydown', { code: 'KeyA' });
  const tuneIn = (index) => {
    audio.follow(makeSession(LEVELS, index), [], 1 / 60);
    run(1.5);
    return audio.snapshot().tune;
  };
  assert.equal(tuneIn(0), 'Dew Rolling');
  const beats = audio.snapshot().beats;
  assert.equal(tuneIn(3), 'Dew Rolling');
  assert.ok(audio.snapshot().beats > beats + 1 && audio.snapshot().bar > 1, 'and it was not begun again');
  assert.equal(tuneIn(4), 'Lantern Brambles');
  assert.equal(tuneIn(11), 'Thin Blue Air');
  audio.onMap(12);
  run(1.5);
  assert.equal(audio.snapshot().tune, 'Where To, Dollop?');
  assert.match(audio.snapshot().arrangement, /counter\+sparkle/, 'the map\'s tune has grown with the journey');
});

test('the tune that is wanted before the first touch is the one that begins at it', () => {
  const { window, audio, run } = setup();
  audio.follow(makeSession(LEVELS, 8), [], 1 / 60);
  window.fire('pointerdown');
  run(0.5);
  assert.equal(audio.snapshot().tune, 'Thin Blue Air');
});

test('the play is followed: a berry brings in the beat on a beat, and is heard as a sound', () => {
  const { window, audio, run } = setup();
  window.fire('keydown', { code: 'ArrowRight' });
  const session = makeSession(LEVELS, 0);
  const step = (hands, steps) => {
    const happened = [];
    for (let i = 0; i < steps; i++) happened.push(...session.step(hands));
    audio.follow(session, happened, steps / 240);
    run(steps / 240);
    return happened;
  };
  step(REST, 240);
  assert.equal(audio.snapshot().arrangement, 'pad+bass+lead whole');
  let eaten = [];
  while (eaten.length === 0) eaten = step({ ...REST, right: true }, 4).filter((event) => event.type === 'eat');
  assert.match(audio.snapshot().asked, /beat/);
  assert.deepEqual(audio.snapshot().heard.filter((name) => name === 'eat'), ['eat']);
  step({ ...REST, right: true }, 240);
  assert.match(audio.snapshot().arrangement, /beat/);
});

test('the stars of a finished level sound one after the other, as they land on the card: once', () => {
  const { window, audio, run } = setup();
  window.fire('keydown', { code: 'KeyA' });
  const session = makeSession(LEVELS, 0);
  session.result = { stars: 2, earned: { finished: true, berries: false, par: true } };
  audio.follow(session, [], 1 / 60);
  audio.follow(session, [], 1 / 60);
  run(0.1);
  assert.deepEqual(audio.snapshot().heard, ['star0', 'star2'], 'the first and the third, each its own');
  session.result = null;
  audio.follow(session, [], 1 / 60);
  assert.deepEqual(audio.snapshot().heard, ['star0', 'star2']);
});

test('held, the audio stops where it is; let go, it goes on from the same moment', () => {
  const { window, contexts, audio, run } = setup();
  window.fire('keydown', { code: 'KeyA' });
  run(2);
  const before = audio.snapshot();
  audio.hold(true);
  run(10);
  const held = audio.snapshot();
  assert.deepEqual([held.running, held.held, held.time, held.beats, held.nextBeatAt], [false, true, before.time, before.beats, before.nextBeatAt]);
  window.fire('keydown', { code: 'KeyA' });
  assert.equal(contexts[0].state, 'suspended', 'a key does not wake what is held on purpose');
  audio.hold(false);
  run(1);
  const after = audio.snapshot();
  assert.equal(after.running, true);
  assert.ok(Math.abs(after.time - before.time - 1) < 1e-6, 'one second later on the audio\'s clock, however long it was held');
});

test('held before the first touch, the audio is made but waits', () => {
  const { window, contexts, audio } = setup();
  audio.hold(true);
  audio.hold(false);
  assert.equal(contexts.length, 0, 'holding makes no audio');
  window.fire('pointerdown');
  assert.equal(contexts[0].state, 'running');
});

test('music and sounds are switched separately, and the page shows both', () => {
  const { window, contexts, audio, el, run, storage } = setup();
  assert.deepEqual([el('music').attributes['aria-checked'], el('sounds').attributes['aria-checked']], ['true', 'true']);
  window.fire('pointerdown');
  run(1);
  audio.toggle('music');
  assert.deepEqual([el('music').attributes['aria-checked'], el('sounds').attributes['aria-checked']], ['false', 'true']);
  assert.equal(el('sound-note').textContent, 'Sounds are on, music is off.');
  assert.equal(storage.kept['dollop.music'], 'off');
  const from = contexts[0].currentTime + 0.5;
  run(3);
  assert.equal(startedBetween(contexts[0], from, 100).filter((node) => node.kind === 'oscillator').length, 0, 'no note of the tune is made');
  const session = makeSession(LEVELS, 0);
  audio.follow(session, [{ type: 'bump', power: 1, thrown: [1] }], 1 / 60);
  assert.deepEqual(audio.snapshot().heard, ['bump'], 'the sounds of the play still are');
  audio.toggle('sounds');
  assert.equal(el('sound-note').textContent, 'Music and sounds are off.');
  assert.equal(window.document.body.dataset.sound, 'off');
  audio.follow(session, [{ type: 'bump', power: 1, thrown: [1] }], 1 / 60);
  assert.deepEqual(audio.snapshot().heard, ['bump']);
  audio.toggle('music');
  assert.equal(el('sound-note').textContent, 'Music is on, sounds are off.');
  assert.equal(window.document.body.dataset.sound, 'on');
});

test('both choices are kept: a page opened again has the switches where they were left', () => {
  const first = setup();
  first.audio.toggle('music');
  const again = setup(first.storage.kept);
  assert.deepEqual([again.el('music').attributes['aria-checked'], again.el('sounds').attributes['aria-checked']], ['false', 'true']);
  assert.deepEqual([again.audio.snapshot().music, again.audio.snapshot().sounds], [false, true]);
  again.window.fire('pointerdown');
  again.run(2);
  assert.equal(startedBetween(again.contexts[0], 0, 100).filter((node) => node.kind === 'oscillator').length, 0, 'and the music stays off from the first touch');
  again.audio.toggle('sounds');
  const third = setup(again.storage.kept);
  assert.deepEqual([third.audio.snapshot().music, third.audio.snapshot().sounds], [false, false]);
  assert.equal(third.window.document.body.dataset.sound, 'off');
});

test('a browser without audio plays in silence, and the page says so', () => {
  const { window, audio, el, run } = setup({}, false);
  window.fire('pointerdown');
  audio.onMap(3);
  audio.follow(makeSession(LEVELS, 0), [{ type: 'bump', power: 1, thrown: [1] }], 1 / 60);
  audio.rest();
  audio.hold(true);
  audio.hold(false);
  audio.toggle('music');
  run(1);
  assert.equal(audio.snapshot().state, 'none');
  assert.match(el('sound-note').textContent, /no sound/);
});

test('while the level waits nothing rolls', () => {
  const { window, contexts, audio } = setup();
  window.fire('pointerdown');
  const session = makeSession(LEVELS, 0);
  for (let i = 0; i < 480; i++) session.step({ ...REST, right: true });
  audio.follow(session, [], 1 / 60);
  const rolling = contexts[0].made.filter((node) => node.kind === 'gain').find((node) => node.gain.events.some((event) => event.kind === 'setTargetAtTime' && event.constant === 0.07));
  assert.ok(rolling.gain.events.at(-1).value > 0, 'a rolling blob is heard');
  audio.rest();
  assert.equal(rolling.gain.events.at(-1).value, 0);
});

test('the game is told when the audio has just been made: once', () => {
  const window = fakeWindow();
  giveAudio(window);
  let told = 0;
  makeAudio(window, makeStore(fakeStorage()), () => { told += 1; });
  assert.equal(told, 0);
  window.fire('pointerdown');
  window.fire('pointerup');
  window.fire('keydown', { code: 'KeyA' });
  assert.equal(told, 1);
});
