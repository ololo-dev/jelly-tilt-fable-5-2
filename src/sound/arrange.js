// What the play asks of the music. The tune itself never changes; what changes is
// which of its voices play and how the melody is played:
//   the blob grows       the beat comes in with the first berry, the second voice
//                        when half the berries are eaten
//   the last berry       the high glints join
//   a split              the melody bursts into short notes with an echo an octave up
//   a gather             the melody is whole again
//   a blob in the air    the bass lets go until something lands
//   a blob lost          the music is heard as through a wall for a moment
//   the flag             the beat stops, every other voice plays the level out
// Pure: the arrangement is a value; the conductor decides when it begins.

import { isGrounded } from '../rules/softbody.js';

/** The layers a tune's voices lie in. */
export const LAYERS = ['pad', 'bass', 'lead', 'beat', 'counter', 'sparkle'];

/** A blob off the ground for less than this is still rolling, seconds. */
const AIR_AFTER = 0.12;
/** How long a lost blob is mourned, seconds. */
const LOST_FOR = 2.4;

/**
 * The state of the play, as far as the music cares.
 * @typedef {{mass: number, of: number, eaten: number, blobs: number, air: boolean, lost: boolean, finished: boolean}} Play
 * mass: the sizes of every blob in the level and home, added up; of: the berries of the level.
 *
 * @typedef {{layers: string[], lead: 'whole' | 'singles', muffled: boolean, name: string}} Arrangement
 * name: the arrangement in one word, the same for the same arrangement.
 */

function arrange(on, lead, muffled) {
  const layers = LAYERS.filter((layer) => on[layer]);
  return { layers, lead, muffled, name: `${layers.join('+')} ${lead}${muffled ? ' muffled' : ''}` };
}

// How far the blob has grown, 0 to 1: the berries it holds, of all the berries of the level.
const grownOf = (play) => (play.of > 0 ? (play.mass - 1) / play.of : 0);
const ateAll = (play) => play.of > 0 && play.eaten >= play.of;

// The level played out: every voice but the beat.
const HOME = arrange({ pad: true, bass: true, lead: true, counter: true, sparkle: true }, 'whole', false);

/** @param {Play} play @returns {Arrangement} */
export function arrangementOf(play) {
  if (play.finished) return HOME;
  const grown = grownOf(play);
  const on = { pad: true, lead: true, bass: !play.air, beat: grown > 0, counter: grown >= 0.5, sparkle: ateAll(play) };
  return arrange(on, play.blobs > 1 ? 'singles' : 'whole', play.lost);
}

/** The map's tune grows with the journey: a voice more for every region reached. @param {number} opened  levels open */
export function mapArrangement(opened) {
  return arrange({ pad: true, bass: true, lead: true, counter: opened > 4, sparkle: opened > 8 }, 'whole', false);
}

/** What has to be remembered between pictures to hear the play: how long in the air, how long since a loss. */
export function makeEar() {
  return { airFor: 0, sinceLost: Infinity };
}

/**
 * Hear one picture's worth of the world.
 * @param {ReturnType<typeof makeEar>} ear
 * @param {import('../rules/world.js').World} world
 * @param {{type: string}[]} events  what happened since the last picture
 * @param {number} dt  seconds since the last picture
 * @returns {Play}
 */
export function listen(ear, world, events, dt) {
  const flying = world.blobs.length > 0 && !world.blobs.some(isGrounded);
  ear.airFor = flying ? ear.airFor + dt : 0;
  ear.sinceLost = events.some((event) => event.type === 'lost') ? 0 : ear.sinceLost + dt;
  return {
    mass: world.blobs.reduce((sum, blob) => sum + blob.size, world.arrived),
    of: world.berries.length,
    eaten: world.eaten,
    blobs: world.blobs.length,
    air: ear.airFor > AIR_AFTER,
    lost: ear.sinceLost < LOST_FOR,
    finished: world.finished,
  };
}
