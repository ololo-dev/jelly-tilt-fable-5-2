import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSound, landingLoudness, rollRumble } from '../src/ui/sound.js';

/** A parameter of an audio node that remembers what it was set to. */
function param() {
  const set = [];
  const keep = (value, at) => set.push({ value, at });
  return { set, value: 0, setValueAtTime: keep, exponentialRampToValueAtTime: keep, setTargetAtTime: keep };
}

/** A stand-in for the browser's AudioContext: every node made is kept, by kind. */
class FakeAudio {
  static made = [];

  constructor() {
    Object.assign(this, { currentTime: 10, sampleRate: 8000, destination: { kind: 'out' }, nodes: [], resumed: 0 });
    FakeAudio.made.push(this);
  }

  node(kind, more = {}) {
    const node = { kind, started: null, stopped: null, connect: (to) => to, start: (at = 0) => (node.started = at), stop: (at) => (node.stopped = at), ...more };
    this.nodes.push(node);
    return node;
  }

  of = (kind) => this.nodes.filter((node) => node.kind === kind);
  resume = () => (this.resumed += 1);
  createGain = () => this.node('gain', { gain: param() });
  createOscillator = () => this.node('oscillator', { frequency: param() });
  createBiquadFilter = () => this.node('filter', { frequency: param() });
  createBufferSource = () => this.node('source');
  createBuffer = (channels, length) => ({ length, samples: new Float32Array(length), getChannelData() { return this.samples; } });
}

/** A sound that has been woken, and the audio it plays through. */
function woken() {
  const sound = createSound(FakeAudio);
  sound.wake();
  return { sound, audio: FakeAudio.made.at(-1) };
}

/** The loudest a voice starts at, among the gains made after the first `skip` nodes. */
function loudest(audio, skip = 0) {
  const starts = audio.nodes.slice(skip).filter((node) => node.kind === 'gain').map((node) => node.gain.set[0]?.value ?? 0);
  return Math.max(0, ...starts);
}

test('no sound is made before the player has touched the page', () => {
  const before = FakeAudio.made.length;
  const sound = createSound(FakeAudio);
  sound.play({ kind: 'berry' });
  sound.roll(5);
  sound.setQuiet(false);
  assert.equal(FakeAudio.made.length, before, 'not even an audio context');
  sound.wake();
  sound.wake();
  assert.equal(FakeAudio.made.length, before + 1);
  assert.equal(FakeAudio.made.at(-1).resumed, 2);
});

test('everything that happens has a voice of its own', () => {
  const heard = ['bump', 'berry', 'split', 'gather', 'sting', 'lost', 'home', 'flag', 'star'].map((kind) => {
    const { sound, audio } = woken();
    sound.play({ kind });
    const voices = audio.of('oscillator');
    assert.ok(voices.length > 0 && voices.every((voice) => voice.stopped > voice.started), kind);
    return voices.map((voice) => `${voice.type} ${voice.frequency.set.map((set) => Math.round(set.value))}`).join();
  });
  assert.equal(new Set(heard).size, heard.length);
});

test('something with no voice is silence, not an error', () => {
  const { sound, audio } = woken();
  sound.play({ kind: 'yawn' });
  assert.equal(audio.of('oscillator').length, 0);
});

test('a landing is a thud, louder the harder it is', () => {
  assert.equal(landingLoudness(0.3), 0);
  assert.ok(landingLoudness(2) < landingLoudness(5) && landingLoudness(5) < landingLoudness(8));
  assert.equal(landingLoudness(30), 1);
  const [soft, hard] = [2, 8].map((speed) => {
    const { sound, audio } = woken();
    const idle = audio.nodes.length;
    sound.play({ kind: 'land', speed });
    assert.equal(audio.of('source').length, 2, 'the rumble and the thud');
    return loudest(audio, idle);
  });
  assert.ok(hard > soft * 2);
});

test('a landing too soft to hear makes no thud', () => {
  const { sound, audio } = woken();
  sound.play({ kind: 'land', speed: 0.2 });
  assert.equal(audio.of('source').length, 1);
});

test('a harder bump is louder, and each star rings higher than the one before', () => {
  const [weak, strong] = [0.2, 1].map((strength) => {
    const { sound, audio } = woken();
    const idle = audio.nodes.length;
    sound.play({ kind: 'bump', strength });
    return loudest(audio, idle);
  });
  assert.ok(strong > weak);
  const { sound, audio } = woken();
  for (const nth of [0, 1, 2]) sound.play({ kind: 'star', nth, after: nth });
  const rings = audio.of('oscillator').filter((_, i) => i % 2 === 0);
  assert.deepEqual(rings.map((ring) => ring.started), [10, 11, 12]);
  assert.ok(rings[0].frequency.set[0].value < rings[1].frequency.set[0].value && rings[1].frequency.set[0].value < rings[2].frequency.set[0].value);
});

test('rolling is a rumble that follows the speed', () => {
  assert.deepEqual(rollRumble(0).gain, 0);
  assert.ok(rollRumble(2).gain < rollRumble(4).gain && rollRumble(2).pitch < rollRumble(4).pitch);
  assert.equal(rollRumble(50).gain, rollRumble(500).gain, 'never louder than its limit');
  const { sound, audio } = woken();
  const rumble = audio.of('source')[0];
  assert.deepEqual([rumble.loop, rumble.started], [true, 0]);
  const gain = audio.of('gain')[1].gain;
  sound.roll(1);
  sound.roll(5);
  sound.roll(0);
  assert.ok(gain.set[0].value < gain.set[1].value);
  assert.equal(gain.set[2].value, 0);
});

test('one control turns all sound off, before or after the first touch', () => {
  const early = createSound(FakeAudio);
  early.setQuiet(true);
  early.wake();
  assert.equal(FakeAudio.made.at(-1).of('gain')[0].gain.value, 0);
  const { sound, audio } = woken();
  assert.equal(audio.of('gain')[0].gain.value, 1);
  sound.setQuiet(true);
  assert.equal(audio.of('gain')[0].gain.value, 0, 'the rumble goes too');
  sound.play({ kind: 'flag' });
  sound.play({ kind: 'land', speed: 9 });
  assert.equal(audio.of('oscillator').length, 0);
  sound.setQuiet(false);
  sound.play({ kind: 'flag' });
  assert.ok(audio.of('oscillator').length > 0);
});

test('the noise is the same every time, and stays in range', () => {
  const sound = createSound(
    class extends FakeAudio {
      createBuffer = (channels, length) => (this.buffer = { samples: new Float32Array(length), getChannelData() { return this.samples; } });
    },
  );
  sound.wake();
  const { samples } = FakeAudio.made.at(-1).buffer;
  assert.equal(samples.length, 8000);
  assert.ok(samples.every((sample) => sample >= -1 && sample <= 1));
  assert.ok(new Set(samples).size > 7000);
});

test('a browser with no audio still plays the game', () => {
  const sound = createSound(undefined);
  assert.doesNotThrow(() => {
    sound.wake();
    sound.setQuiet(true);
    sound.play({ kind: 'berry' });
    sound.roll(3);
  });
});
