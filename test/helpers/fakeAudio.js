// A stand-in for the browser's audio: a context whose clock the test moves by hand
// and whose nodes remember what they were told, so a test can ask what would have
// sounded and when.

function param(value = 0) {
  const made = { value, events: [] };
  for (const kind of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime']) {
    made[kind] = (to, time) => made.events.push({ kind, value: to, time });
  }
  made.setTargetAtTime = (to, time, constant) => made.events.push({ kind: 'setTargetAtTime', value: to, time, constant });
  made.cancelScheduledValues = (time) => made.events.push({ kind: 'cancelScheduledValues', time });
  return made;
}

function node(ctx, kind, more = {}) {
  const made = {
    kind,
    to: [],
    connect(target) {
      made.to.push(target);
      return target;
    },
    ...more,
  };
  ctx.made.push(made);
  return made;
}

function source(ctx, kind, more) {
  const made = node(ctx, kind, {
    startedAt: null,
    stoppedAt: null,
    start(at = ctx.currentTime) { made.startedAt = at; },
    stop(at = ctx.currentTime) { made.stoppedAt = at; },
    ...more,
  });
  return made;
}

/** @returns a context that records: `made` holds every node, `pass(seconds)` moves its clock while it runs. */
export function fakeAudioContext() {
  const ctx = {
    currentTime: 0,
    state: 'running',
    sampleRate: 2000,
    made: [],
    /** What the meters read. */
    level: 0,
    createGain: () => node(ctx, 'gain', { gain: param(1) }),
    createOscillator: () => source(ctx, 'oscillator', { type: 'sine', frequency: param(440) }),
    createBufferSource: () => source(ctx, 'hiss', { buffer: null, loop: false }),
    createBiquadFilter: () => node(ctx, 'filter', { type: 'lowpass', frequency: param(350), Q: param(1) }),
    createDynamicsCompressor: () => node(ctx, 'compressor', { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createAnalyser: () => node(ctx, 'analyser', { fftSize: 2048, getFloatTimeDomainData: (samples) => samples.fill(ctx.level) }),
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return { length, sampleRate, getChannelData: () => data };
    },
    suspend() {
      ctx.state = 'suspended';
      return Promise.resolve();
    },
    resume() {
      ctx.state = 'running';
      return Promise.resolve();
    },
    pass(seconds) {
      if (ctx.state === 'running') ctx.currentTime += seconds;
    },
  };
  ctx.destination = node(ctx, 'destination');
  return ctx;
}

/** Give a stand-in window audio. @returns the contexts the page makes, in order */
export function giveAudio(window) {
  const contexts = [];
  window.AudioContext = function AudioContext() {
    const ctx = fakeAudioContext();
    contexts.push(ctx);
    return ctx;
  };
  return contexts;
}

/** The sources (oscillators and stretches of hiss) of a context that begin within a span of its clock. */
export function startedBetween(ctx, from, to) {
  return ctx.made.filter((made) => made.startedAt !== null && made.startedAt >= from - 1e-9 && made.startedAt < to - 1e-9);
}

/** Whether a node's sound ends up in another node. */
export function reaches(from, target) {
  return from === target || from.to.some((next) => reaches(next, target));
}
