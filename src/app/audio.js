// The game's sound on the page. Nothing can be heard before the player has
// touched the page or pressed a key: only then is the browser's audio made, and
// the tune of wherever the player is begins. From then on the tune follows the
// play, the world's events are heard, and the two switches (music, sounds) open
// and close their ways. The choices are kept. Holding the sound (a pause, a
// hidden page) stops the audio's own clock, so it goes on from the same moment.

import { isGrounded, velocityOf } from '../rules/softbody.js';
import { STARS } from '../rules/stars.js';
import { arrangementOf, listen, makeEar, mapArrangement } from '../sound/arrange.js';
import { makePlayer } from '../sound/player.js';
import { tuneFor } from '../sound/tunes.js';
import { regionOf } from '../view/regions.js';

/** Each star's note sounds as the star lands on the card, seconds after the level is finished: see styles.css. */
const STAR_AFTER = [0.38, 0.76, 1.14];

/**
 * What counts as a touch or a key. A browser lets a page sound only after one of them, and not every
 * browser at the same one (a finger counts when it is lifted), so the audio is woken at each.
 */
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];

/** What the page says about the sound: before it may be heard, and by what is switched on. */
const NOTES = {
  none: 'This browser gives no sound.',
  waiting: 'Sound wakes at your first touch or key.',
  'music sounds': 'Music and sounds are on.',
  music: 'Music is on, sounds are off.',
  sounds: 'Sounds are on, music is off.',
  '': 'Music and sounds are off.',
};

// How fast the fastest blob on the ground moves, m/s: what the rolling follows.
function rollingSpeed(world) {
  if (world.finished) return 0;
  return world.blobs.filter(isGrounded).reduce((fastest, blob) => {
    const v = velocityOf(blob);
    return Math.max(fastest, Math.hypot(v.x, v.y));
  }, 0);
}

// The state of the sound in one word, for the page.
function stateOf(window, awake, on) {
  if (!contextOf(window)) return 'none';
  if (!on.music && !on.sounds) return 'off';
  return awake ? 'on' : 'waiting';
}

const contextOf = (window) => window.AudioContext ?? window.webkitAudioContext;

// Write the state of the sound on the page: the two switches, the line under them, the mark on the page.
function show(window, awake, on) {
  const { document } = window;
  const state = stateOf(window, awake, on);
  document.body.dataset.sound = state;
  document.getElementById('music').setAttribute('aria-checked', String(on.music));
  document.getElementById('sounds').setAttribute('aria-checked', String(on.sounds));
  const note = NOTES[state] ?? NOTES[['music', 'sounds'].filter((which) => on[which]).join(' ')];
  document.getElementById('sound-note').textContent = note;
  document.getElementById('sound-chip').textContent = note;
}

// Hears a level: the ear that follows its world, begun anew with every new world, and the stars of its result.
function makeListener() {
  let ear = makeEar();
  let world = null;
  let result = null;
  return {
    /** The play of this picture. */
    play(session, events, dt) {
      if (session.world !== world) ear = makeEar();
      world = session.world;
      return listen(ear, world, events, dt);
    },
    /** The stars that have just been earned: their places on the card. */
    newStars(session) {
      if (session.result === result) return [];
      result = session.result;
      if (!result) return [];
      return STARS.map((star, i) => (result.earned[star] ? i : -1)).filter((i) => i >= 0);
    },
  };
}

// What a picture of a level sounds like: its events, the rolling, the stars that were just earned.
function sound(player, world, events, play, stars) {
  player.events(events, play);
  player.rolling(rollingSpeed(world));
  for (const star of stars) player.star(star, STAR_AFTER[star]);
}

/**
 * @param {Window} window
 * @param {ReturnType<import('./store.js').makeStore>} store
 * @param {() => void} [onMade]  called when the audio has just been made: a browser can take a
 *   fifth of a second over it, in which the page stands still
 */
export function makeAudio(window, store, onMade = () => {}) {
  const on = { music: store.music(), sounds: store.sounds() };
  const listener = makeListener();
  let ctx = null;
  let player = null;
  let held = false;
  let wanted = { tune: tuneFor('map'), arrangement: mapArrangement(1) };

  // The first touch or key makes the audio; every later one wakes it if the browser put it to sleep.
  function wake() {
    const Context = contextOf(window);
    if (!Context) return;
    if (!ctx) {
      ctx = new Context();
      player = makePlayer(ctx, on, wanted.tune, wanted.arrangement);
      show(window, true, on);
      onMade();
    }
    if (!held && ctx.state === 'suspended') ctx.resume();
  }

  function want(tune, arrangement) {
    wanted = { tune, arrangement };
    player?.ask(tune, arrangement);
  }
  for (const type of GESTURES) window.addEventListener(type, wake, true);
  show(window, false, on);

  return {
    /** The map is up: its tune, grown by how far the player has come. */
    onMap(opened) {
      want(tuneFor('map'), mapArrangement(opened));
      player?.rolling(0);
    },
    /** A picture of a level was played: the tune of its region follows the play, its events are heard. */
    follow(session, events, dt) {
      const play = listener.play(session, events, dt);
      const stars = listener.newStars(session);
      want(tuneFor(regionOf(session.level.id).name), arrangementOf(play));
      if (player) sound(player, session.world, events, play, stars);
    },
    /** The level waits: nothing rolls. */
    rest: () => player?.rolling(0),
    /** Every picture: hand the music its next beats. */
    frame: () => player?.pump(),
    /** Stop the sound where it is, or let it go on from there. */
    hold(stop) {
      held = stop;
      if (!ctx) return;
      if (stop) ctx.suspend();
      else ctx.resume();
    },
    /** Switch the music or the sounds; the choice is kept. @param {'music' | 'sounds'} which */
    toggle(which) {
      on[which] = !on[which];
      store.setSound(which, on[which]);
      player?.turnOn(which, on[which]);
      show(window, Boolean(ctx), on);
    },
    /** For the checks: what plays, what is on, where the audio's clock is. */
    snapshot: () => ({
      state: stateOf(window, Boolean(ctx), on),
      ...on,
      held,
      running: ctx?.state === 'running',
      time: ctx?.currentTime ?? 0,
      wanted: wanted.tune.name,
      ...player?.state(),
    }),
  };
}
