// What the readouts say: the time, the berries, the bumps, the little map, the
// hint and the card with its stars, all as plain values taken from the session.
// Nothing here touches the page; hud.js writes these values to it.

import { centreOf } from '../rules/softbody.js';
import { STARS } from '../rules/stars.js';
import { leftOf, timeOf } from '../rules/world.js';

/** Seconds as the readouts show them: 7.5 -> "7.50", 83.2 -> "1:23.20". */
export function formatTime(seconds) {
  const whole = Math.floor(seconds / 60);
  const rest = (seconds - whole * 60).toFixed(2);
  return whole ? `${whole}:${rest.padStart(5, '0')}` : rest;
}

const pathOf = (points) => `M${points.map((p) => `${p.x},${-p.y}`).join(' L')}`;

/** The level as a small map: SVG path data in metres, y pointing down. */
export function mapOf(level) {
  const { strips, rocks, minX, maxX, lowest } = level.terrain;
  const floor = 1.5 - lowest;
  const top = Math.max(...strips.flat().map((p) => p.y));
  const ground = strips.map((strip) => `${pathOf(strip)} L${strip.at(-1).x},${floor} L${strip[0].x},${floor} Z`);
  const { x, y } = level.flag;
  return {
    viewBox: `${minX - 1} ${-top - 1} ${maxX - minX + 2} ${top + floor + 1}`,
    ground: [...ground, ...rocks.map((rock) => `${pathOf(rock)} Z`)].join(' '),
    flag: `M${x},${-y} v-3.4 l2.6,1 l-2.6,1`,
  };
}

// Every blob as a dot on the map, bigger for a grown one.
function dotsOf(blobs) {
  return blobs.map((blob) => {
    const c = centreOf(blob);
    const r = (0.7 + 0.8 * blob.radius).toFixed(2);
    return `M${(c.x - r).toFixed(1)},${(-c.y).toFixed(1)} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0`;
  }).join(' ');
}

function bumpsText(count) {
  return count === 1 ? '1 bump' : `${count} bumps`;
}

// The hint tells the next thing worth knowing: the bump first, then split, then gather.
function hintOf(session) {
  const { world, mode } = session;
  if (world.finished) return 'off';
  if (session.guest) return 'watch';
  if (mode === 'demo') return 'demo';
  if (world.blobs.length > 1) return 'gather';
  if (world.blobs.some((blob) => blob.size > 1)) return 'split';
  return world.bumps > 0 ? 'off' : 'tilt';
}

function titleOf(session) {
  if (session.guest) return `The run of ${session.guest.name}`;
  return session.mode === 'demo' ? 'That is the way!' : 'Home!';
}

// What the card says under the numbers: whether the run counts, and how it compares.
function noteOf(session) {
  const { result, progress } = session;
  if (!result) return '';
  if (session.guest) return 'A run from the tables.';
  if (!result.counted) return 'Watched, not earned: play it yourself for the stars.';
  const best = progress.levels[result.level];
  return best.time === result.time && best.stars === result.stars ? 'Your best run of this level.' : `Your best: ${formatTime(best.time)} s.`;
}

/** What the HUD shows for a session, as plain values. */
export function readoutOf(session, held) {
  const { world, mode, level } = session;
  return {
    mode,
    level: `${level.id}|${level.name}`,
    time: formatTime(timeOf(world)),
    berries: `${world.eaten}/${world.berries.length}`,
    left: String(leftOf(world)),
    home: String(world.arrived),
    dots: dotsOf(world.blobs),
    charge: world.charge.toFixed(2),
    held: ['left', 'right', 'split', 'gather'].filter((what) => held[what]).join(' '),
    finished: world.finished,
    next: session.hasNext(),
    bumps: bumpsText(world.bumps),
    hint: hintOf(session),
    title: titleOf(session),
    // One letter a star, in the order they are shown: earned or not.
    stars: session.result ? STARS.map((star) => (session.result.earned[star] ? '1' : '0')).join('') : '',
    par: formatTime(level.par),
    note: noteOf(session),
  };
}
