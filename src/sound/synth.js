// Makes sounds on a Web Audio context: one note is a few oscillators or a stretch
// of hiss under an envelope, begun and ended on the context's own clock. Every
// note brings its own nodes and lets them go when it is over, and every note
// begins and ends at nothing, so no note clicks.

import { HIT_AT, INSTRUMENTS } from './instruments.js';

/** The hiss lasts this long before it repeats, seconds. */
const HISS = 2;

// The same hiss on every visit: a small generator of its own, not the page's dice.
function hissFor(ctx) {
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * HISS), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 22222;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = seed / 1073741823.5 - 1;
  }
  return buffer;
}

// The loudness of a note over time. @returns the moment the note has died away
function shape(gain, instrument, note) {
  const peak = note.at + instrument.attack;
  const ending = Math.max(peak, note.at + note.length);
  gain.setValueAtTime(0, note.at);
  gain.linearRampToValueAtTime(note.gain, peak);
  gain.setTargetAtTime(note.gain * instrument.hold, peak, instrument.fall / 3);
  gain.setTargetAtTime(0, ending, instrument.release / 3);
  return ending + instrument.release * 2.5;
}

// The pitch of one oscillator over the note: steady, sliding in from its glide, or sliding to another note.
function tune(frequency, instrument, note, ratio) {
  const pitch = (note.frequency ?? HIT_AT) * ratio;
  const [from, seconds] = instrument.glide ?? [1, 0];
  frequency.setValueAtTime(pitch * from, note.at);
  if (seconds > 0) frequency.exponentialRampToValueAtTime(pitch, note.at + seconds);
  if (note.to) frequency.exponentialRampToValueAtTime(note.to * ratio, note.at + note.length);
}

function oscillators(ctx, instrument, note, out) {
  return instrument.partials.map(([ratio, level]) => {
    const oscillator = ctx.createOscillator();
    oscillator.type = instrument.wave;
    tune(oscillator.frequency, instrument, note, ratio);
    const part = ctx.createGain();
    part.gain.value = level;
    oscillator.connect(part);
    part.connect(out);
    return oscillator;
  });
}

function hiss(ctx, buffer, note, out) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(out);
  return [source];
}

// The filter a sound passes through, if it has one; a hiss may be told where to ring (note.frequency).
function filtered(ctx, instrument, note, out) {
  if (!instrument.filter) return out;
  const filter = ctx.createBiquadFilter();
  filter.type = instrument.filter;
  filter.frequency.value = instrument.noise ? note.frequency ?? instrument.cutoff : instrument.cutoff;
  filter.connect(out);
  return filter;
}

/**
 * @param {BaseAudioContext} ctx
 * @returns {{play: (out: AudioNode, note: import('./conductor.js').Sounding & {to?: number}) => void, hiss: AudioBuffer}}
 */
export function makeSynth(ctx) {
  const buffer = hissFor(ctx);
  return {
    hiss: buffer,
    /** Make one sound into `out`. A sound nobody could hear is not made. */
    play(out, note) {
      const instrument = INSTRUMENTS[note.sound];
      if (!instrument || note.gain <= 0) return;
      const envelope = ctx.createGain();
      const over = shape(envelope.gain, instrument, note);
      envelope.connect(filtered(ctx, instrument, note, out));
      const sources = instrument.noise ? hiss(ctx, buffer, note, envelope) : oscillators(ctx, instrument, note, envelope);
      for (const source of sources) {
        source.start(note.at);
        source.stop(over);
      }
    },
  };
}
