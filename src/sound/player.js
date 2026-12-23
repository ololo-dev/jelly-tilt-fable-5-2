// Plays the music and the sounds on a Web Audio context: asks the conductor for
// the beats that begin soon, hands their notes to the synth, and makes the sounds
// of the play at once. The context's clock is the only clock: when the context is
// suspended nothing is asked for, and everything goes on from the same beat.

import { ask, beatsUntil, makeConductor, resumeAt, switchTo } from './conductor.js';
import { makeMixer } from './mixer.js';
import { keyOf } from './notes.js';
import { makeRoll } from './roll.js';
import { rollOf, soundsOf, starSound } from './sfx.js';
import { makeSynth } from './synth.js';

/** Notes are handed to the context this long before they sound, seconds: longer than a slow picture. */
const AHEAD = 0.25;

/** The first beat falls this long after the start, and a sound of the play this long after its cause, seconds. */
const SOON = 0.06;

const AT_ONCE = 0.012;

/** How many of the last sounds are remembered, for the checks. */
const REMEMBERED = 12;

// Where the conductor is. `last` is the beat handed out last.
function stateOf(conductor, last) {
  return {
    tune: conductor.tune.name,
    beats: conductor.count,
    bar: last ? last.bar + 1 : 0,
    beat: last ? (last.index % last.tune.beats) + 1 : 0,
    nextBeatAt: conductor.at,
    arrangement: conductor.arrangement.name,
    asked: conductor.wanted.name,
  };
}

/**
 * @param {BaseAudioContext} ctx
 * @param {{music: boolean, sounds: boolean}} on  what is switched on
 * @param {import('./tunes.js').ReadTune} tune  the tune to begin with
 * @param {import('./arrange.js').Arrangement} arrangement
 */
export function makePlayer(ctx, on, tune, arrangement) {
  const mixer = makeMixer(ctx, on);
  const synth = makeSynth(ctx);
  const conductor = makeConductor(tune, ctx.currentTime + SOON, arrangement);
  const roll = makeRoll(ctx, synth, mixer.sounds);
  const heard = [];
  let last = null;
  let muffled = false;

  function begin(beat) {
    if (beat.fresh) mixer.turn(beat.at);
    if (beat.arrangement.muffled !== muffled) {
      muffled = beat.arrangement.muffled;
      mixer.muffle(muffled, beat.at);
    }
    // Music that is switched off is counted on in silence: switched on, it is where it would have been.
    if (on.music) for (const note of beat.notes) synth.play(mixer.deck(), note);
    last = beat;
  }

  function make(name, notes) {
    if (!on.sounds) return;
    const now = ctx.currentTime + AT_ONCE;
    for (const note of notes) synth.play(mixer.sounds, { ...note, at: now + note.at });
    heard.push(name);
    if (heard.length > REMEMBERED) heard.shift();
  }

  const key = () => keyOf((conductor.next ?? conductor.tune).key);

  return {
    /** Ask for a tune and an arrangement: both begin with the next beat. */
    ask(wanted, how) {
      switchTo(conductor, wanted);
      ask(conductor, how);
    },
    /** Hand out the beats that begin soon. Call it with every picture. */
    pump() {
      const now = ctx.currentTime;
      // The page stood still for longer than was handed out: go on from now, not from then.
      if (conductor.at < now) resumeAt(conductor, now + SOON);
      beatsUntil(conductor, now + AHEAD).forEach(begin);
    },
    /** The sounds of what happened in the world since the last picture. */
    events(events, play) {
      for (const sound of soundsOf(events, key(), play)) make(sound.name, sound.notes);
    },
    /** The note of a star, after a wait in seconds. */
    star(index, wait) {
      make(`star${index}`, starSound(key(), index).map((note) => ({ ...note, at: note.at + wait })));
    },
    /** How fast the fastest blob on the ground rolls, m/s. */
    rolling(speed) {
      roll(on.sounds ? rollOf(key(), speed) : { gain: 0, frequency: 200 });
    },
    /** Switch the music or the sounds on or off. */
    turnOn(which, open) {
      on[which] = open;
      mixer.turnOn(which, open);
    },
    /** Where the music is and what was heard: for the readouts and the checks. */
    state: () => ({ ...stateOf(conductor, last), heard: [...heard], loud: mixer.heard() }),
  };
}
