// The rolling on the audio context: one hiss that never stops, through a filter
// that rings. How loud it is and where it rings is set as the blob rolls.

/** The rolling follows the speed in about this time, seconds. */
const ROLL_EASE = 0.07;

// The rolling: one hiss that never stops, through a filter that rings; how loud and where it rings is set as the blob rolls.
export function makeRoll(ctx, synth, out) {
  const source = ctx.createBufferSource();
  source.buffer = synth.hiss;
  source.loop = true;
  const ring = ctx.createBiquadFilter();
  ring.type = 'bandpass';
  ring.Q.value = 1.4;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(ring);
  ring.connect(gain);
  gain.connect(out);
  source.start();
  return ({ gain: loud, frequency }) => {
    gain.gain.setTargetAtTime(loud, ctx.currentTime, ROLL_EASE);
    ring.frequency.setTargetAtTime(frequency, ctx.currentTime, ROLL_EASE);
  };
}
