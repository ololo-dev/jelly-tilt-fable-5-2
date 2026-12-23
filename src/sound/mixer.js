// Where the sounds go on their way out: the music and the sounds of the play each
// have a way of their own, so each can be switched off and measured alone; both
// end in one compressor that keeps the sum from clipping. The music runs through
// one of two decks, so that an old tune can fade while a new one begins, and
// through a filter that can muffle it.

/** How loud each way is when it is on. The sounds sit a little above the music, never far. */
export const LEVELS = { music: 0.62, sounds: 0.7 };
/** The muffle filter, Hz: wide open, and shut. */
const OPEN = 18000;
const SHUT = 480;
/** An old tune fades in this time while the new one begins, seconds: shorter than any beat. */
export const CROSSFADE = 0.4;
/** A switch moves the loudness in about this time, seconds: no click. */
const SWITCH = 0.03;

function meterOn(ctx, node) {
  const meter = ctx.createAnalyser();
  meter.fftSize = 2048;
  node.connect(meter);
  const samples = new Float32Array(meter.fftSize);
  /** How loud the way is just now: the root of the mean square of what passed. */
  return () => {
    meter.getFloatTimeDomainData(samples);
    return Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
  };
}

function way(ctx, level, out) {
  const gain = ctx.createGain();
  gain.gain.value = level;
  gain.connect(out);
  return gain;
}

/**
 * @param {BaseAudioContext} ctx
 * @param {{music: boolean, sounds: boolean}} on  which of the two ways is open at the start
 */
export function makeMixer(ctx, on) {
  const out = ctx.createDynamicsCompressor();
  // A gentle hand: it only leans on the loudest moments, when every voice and a sound of the play meet.
  out.threshold.value = -9;
  out.knee.value = 9;
  out.ratio.value = 5;
  out.attack.value = 0.004;
  out.release.value = 0.2;
  out.connect(ctx.destination);
  const ways = { music: way(ctx, on.music ? LEVELS.music : 0, out), sounds: way(ctx, on.sounds ? LEVELS.sounds : 0, out) };
  const muffle = ctx.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = OPEN;
  muffle.connect(ways.music);
  const decks = [way(ctx, 1, muffle), way(ctx, 1, muffle)];
  const meters = { music: meterOn(ctx, ways.music), sounds: meterOn(ctx, ways.sounds) };
  let live = 0;
  return {
    /** Where the sounds of the play go in. */
    sounds: ways.sounds,
    /** Where the notes of the tune that plays go in. */
    deck: () => decks[live],
    /** At a moment, let the tune that plays fade and give the next one a deck of its own. */
    turn(at) {
      const old = decks[live].gain;
      old.setValueAtTime(1, at);
      old.linearRampToValueAtTime(0, at + CROSSFADE);
      live = 1 - live;
      const fresh = decks[live].gain;
      fresh.cancelScheduledValues(at);
      fresh.setValueAtTime(1, at);
    },
    /** From a moment on the music is heard as through a wall, or clearly again. */
    muffle(shut, at) {
      muffle.frequency.setTargetAtTime(shut ? SHUT : OPEN, at, shut ? 0.07 : 0.45);
    },
    /** Open or close the music or the sounds. */
    turnOn(which, open) {
      ways[which].gain.setTargetAtTime(open ? LEVELS[which] : 0, ctx.currentTime, SWITCH);
    },
    /** How loud each way is just now. */
    heard: () => ({ music: meters.music(), sounds: meters.sounds() }),
  };
}
