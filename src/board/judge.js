// The judge: a run comes in as its recording and is played under the rules of the
// world. What goes on the table is what the recording gives, never what was claimed.

import { STEP_HZ } from '../rules/constants.js';
import { GIVE_UP_AFTER, playRecording } from '../rules/play.js';
import { cleanName, HOUSE } from './names.js';

/** No level could ever take longer than this many steps: a longer recording is not played. */
export const MAX_STEPS = GIVE_UP_AFTER * STEP_HZ;
/** Nobody changes what they hold more often than this in one run. */
export const MAX_ENTRIES = 5000;

const HOLDS = ['none', 'left', 'right', 'both'];

function isEntry(entry) {
  return typeof entry === 'object' && entry !== null && Number.isInteger(entry.step) && entry.step >= 0 && HOLDS.includes(entry.hold);
}

const inOrder = (recording) => recording.every((entry, i) => i === 0 || entry.step > recording[i - 1].step);

/**
 * A recording as the judge reads it: the tilts, bumps, splits and gathers, each at its step,
 * and nothing else.
 * @param {unknown} sent
 * @returns {{recording: object[]} | {refused: string}}
 */
export function readRecording(sent) {
  if (!Array.isArray(sent) || sent.length > MAX_ENTRIES || !sent.every(isEntry) || !inOrder(sent)) return { refused: 'recording' };
  if (sent.length && sent.at(-1).step > MAX_STEPS) return { refused: 'too long' };
  return {
    recording: sent.map((entry) => ({
      step: entry.step,
      hold: entry.hold,
      ...(entry.split === true && { split: true }),
      ...(entry.gather === true && { gather: true }),
    })),
  };
}

// Who sent it: a name the tables can take, and not the name of the house.
function readName(sent) {
  const name = cleanName(sent);
  if (name === null) return { refused: 'name' };
  return name === HOUSE ? { refused: 'house' } : { name };
}

/**
 * Judge a run that was sent in.
 * @param {import('../rules/levels.js').Level[]} levels
 * @param {{name?: unknown, level?: unknown, recording?: unknown}} sent  whatever arrived
 * @returns {{refused: string} | {level: number, name: string, stars: number, time: number, recording: object[]}}
 *   refused with the reason ('name', 'house', 'level', 'recording', 'too long', 'not finished'),
 *   or the run as the rules played it
 */
export function judge(levels, sent) {
  const level = levels.find((one) => one.id === sent?.level);
  if (!level) return { refused: 'level' };
  const who = readName(sent.name);
  const what = readRecording(sent.recording);
  const refused = who.refused ?? what.refused;
  if (refused) return { refused };
  const result = playRecording(level, what.recording);
  if (!result.finished) return { refused: 'not finished' };
  return { level: level.id, name: who.name, stars: result.stars, time: result.time, recording: what.recording };
}
