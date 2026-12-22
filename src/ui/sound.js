// The sounds, made here from oscillators and a little noise: nothing is
// loaded and nothing is borrowed. Each thing that happens has a voice of its
// own; rolling is a soft rumble that follows the speed. No sound is made
// before `wake()`, which the page calls on the player's first touch or key.

const NOISE_SECONDS = 1;
const ROLL = { gain: 0.035, most: 0.22, pitch: 140, rise: 90, ease: 0.08 }; // rumble per m/s of rolling
const HARD_LANDING = 9; // m/s: a landing this hard is as loud as landings get
const QUIETEST_LANDING = 0.8; // m/s: softer than this is not heard

/**
 * The voices: lists of notes { wave, from, to (Hz), at, for (s), gain }.
 * A note glides from `from` to `to`; its loudness falls away over its length.
 */
const VOICES = {
  bump: ({ strength = 1 }) => [{ wave: 'triangle', from: 110, to: 300, for: 0.22, gain: 0.25 + 0.3 * strength }],
  berry: () => [
    { wave: 'sine', from: 700, to: 760, for: 0.07, gain: 0.3 },
    { wave: 'sine', from: 1050, to: 1180, at: 0.07, for: 0.12, gain: 0.3 },
  ],
  split: () => [0, 1, 2].map((n) => ({ wave: 'square', from: 520 - 90 * n, to: 260 - 40 * n, at: 0.045 * n, for: 0.09, gain: 0.14 })),
  gather: () => [
    { wave: 'sine', from: 240, to: 520, for: 0.26, gain: 0.3 },
    { wave: 'sine', from: 360, to: 780, at: 0.05, for: 0.24, gain: 0.16 },
  ],
  sting: () => [{ wave: 'sawtooth', from: 900, to: 420, for: 0.12, gain: 0.16 }],
  lost: () => [{ wave: 'sine', from: 420, to: 110, for: 0.55, gain: 0.3 }],
  home: () => [{ wave: 'triangle', from: 520, to: 790, for: 0.18, gain: 0.26 }],
  flag: () => [523, 659, 784, 1047].map((pitch, n) => ({ wave: 'triangle', from: pitch, to: pitch, at: 0.09 * n, for: 0.3, gain: 0.24 })),
  star: ({ nth = 0, after = 0 }) => [
    { wave: 'sine', from: 880 * (1 + nth / 4), to: 880 * (1 + nth / 4), at: after, for: 0.4, gain: 0.3 },
    { wave: 'sine', from: 1760 * (1 + nth / 4), to: 1760 * (1 + nth / 4), at: after, for: 0.25, gain: 0.1 },
  ],
};

/** How loud a landing at this speed is, 0 to 1: harder is louder. */
export function landingLoudness(speed) {
  if (speed < QUIETEST_LANDING) return 0;
  return Math.min(1, speed / HARD_LANDING);
}

/** The rumble of rolling at this speed: { gain, pitch }. Faster is louder and brighter. */
export function rollRumble(speed) {
  return { gain: Math.min(ROLL.most, ROLL.gain * speed), pitch: ROLL.pitch + ROLL.rise * speed };
}

/** A second of soft noise to make thuds and the rumble from. The same noise every time. */
function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * NOISE_SECONDS), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < samples.length; i++) {
    seed = (seed * 16807) % 2147483647;
    samples[i] = (seed / 2147483647) * 2 - 1;
  }
  return buffer;
}

/** Noise through a low-pass filter into its own gain: { source, filter, gain }, not yet started. */
function noiseVoice(ctx, buffer, out) {
  const [source, filter, gain] = [ctx.createBufferSource(), ctx.createBiquadFilter(), ctx.createGain()];
  source.buffer = buffer;
  filter.type = 'lowpass';
  source.connect(filter).connect(gain).connect(out);
  return { source, filter, gain };
}

function playNote(ctx, out, note) {
  const start = ctx.currentTime + (note.at ?? 0);
  const [voice, gain] = [ctx.createOscillator(), ctx.createGain()];
  voice.type = note.wave;
  voice.frequency.setValueAtTime(note.from, start);
  voice.frequency.exponentialRampToValueAtTime(note.to, start + note.for);
  gain.gain.setValueAtTime(note.gain, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + note.for);
  voice.connect(gain).connect(out);
  voice.start(start);
  voice.stop(start + note.for);
}

/** A thud: a short burst of low noise, louder and a little longer the harder the landing. */
function playThud(ctx, out, buffer, loudness) {
  const { source, filter, gain } = noiseVoice(ctx, buffer, out);
  const [start, length] = [ctx.currentTime, 0.08 + 0.1 * loudness];
  filter.frequency.setValueAtTime(160 + 260 * loudness, start);
  gain.gain.setValueAtTime(0.7 * loudness, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  source.start(start);
  source.stop(start + length);
}

/** The audio graph, built on the first touch: a master gain, the noise, and the rumble kept running. */
function build(Audio, quiet) {
  const ctx = new Audio();
  const master = ctx.createGain();
  master.gain.value = quiet ? 0 : 1;
  master.connect(ctx.destination);
  const noise = noiseBuffer(ctx);
  const rumble = noiseVoice(ctx, noise, master);
  rumble.source.loop = true;
  rumble.gain.gain.value = 0;
  rumble.source.start();
  return { ctx, master, noise, rumble };
}

/** `Audio` is the browser's AudioContext, or nothing where there is none: then every call is a no-op. */
export function createSound(Audio) {
  let rig = null;
  let quiet = false;
  return {
    /** The player has touched the page: sound may begin. */
    wake() {
      if (!rig && Audio) rig = build(Audio, quiet);
      rig?.ctx.resume?.();
    },
    /** One control for all of it. */
    setQuiet(now) {
      quiet = now;
      if (rig) rig.master.gain.value = quiet ? 0 : 1;
    },
    /** The voice of something that happened: an event of `happenings`, or a star. */
    play(event) {
      if (!rig || quiet) return;
      if (event.kind === 'land') {
        const loudness = landingLoudness(event.speed);
        if (loudness > 0) playThud(rig.ctx, rig.master, rig.noise, loudness);
      }
      for (const note of VOICES[event.kind]?.(event) ?? []) playNote(rig.ctx, rig.master, note);
    },
    /** Keep the rumble at the speed of the fastest blob rolling on the ground; 0 is silence. */
    roll(speed) {
      if (!rig) return;
      const { gain, pitch } = rollRumble(speed);
      rig.rumble.gain.gain.setTargetAtTime(gain, rig.ctx.currentTime, ROLL.ease);
      rig.rumble.filter.frequency.setTargetAtTime(pitch, rig.ctx.currentTime, ROLL.ease);
    },
  };
}
