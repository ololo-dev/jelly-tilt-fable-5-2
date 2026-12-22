// The readouts: the clock, the tilt, the charge, the counts, which
// controls are held and the card that shows the stars at the flag.

import { MAX_TILT_DEGREES } from '../core/constants.js';
import { isOpen, starsFor } from '../core/progress.js';
import { clockSeconds, singlesLeft } from '../core/world.js';

/** Seconds after the flag at which each star earned shows on the card (the stylesheet's delays) and is heard. */
export const STAR_AFTER = { finish: 0.35, berries: 0.8, par: 1.25 };

function mode(session) {
  if (session.world.finished) return 'finished';
  return session.demo ? 'demo' : 'play';
}

/**
 * What the readouts should say, as plain values. `page` is what only the
 * page knows: { screen, asking, paused, bones, quiet, calm, leaning, canLean },
 * and `touched`, the controls under the player's thumbs, when the phone's lean holds the rest.
 */
export function readouts(session, page) {
  const { world, level, keys } = session;
  const degrees = Math.round(world.lean * MAX_TILT_DEGREES);
  return {
    ...page,
    mode: mode(session),
    time: clockSeconds(world).toFixed(2),
    par: `${level.par} s`,
    tilt: `${Math.abs(degrees)}°`,
    degrees,
    charge: world.charge.toFixed(3),
    bumps: world.bumps === 1 ? '1 bump' : `${world.bumps} bumps`,
    level: `Level ${level.id}, ${level.name}`,
    blobs: String(singlesLeft(world)),
    berries: `${world.eaten}/${world.berries.length}`,
    arrived: String(world.arrived),
    stars: starsFor(world),
    next: isOpen(session.progress, session.levels, session.index + 1),
    held: page.touched ?? keys,
    demo: session.demo,
    helped: session.helped,
  };
}

function write(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function press(element, pressed) {
  element.setAttribute('aria-pressed', String(pressed));
}

function flag(root, values, names) {
  for (const name of names) root.dataset[name] = String(values[name]);
}

/** Put the readouts on the page. `parts` are the page's elements by name. */
export function showReadouts(parts, values) {
  flag(parts.root, values, ['mode', 'demo', 'helped', 'screen', 'asking', 'next', 'paused', 'calm', 'canLean']);
  parts.root.style.setProperty('--charge', values.charge);
  parts.root.style.setProperty('--tilt', `${values.degrees}deg`);
  for (const name of ['time', 'par', 'tilt', 'level', 'blobs', 'berries', 'arrived']) write(parts[name], values[name]);
  write(parts.finishTime, `${values.time} s`);
  write(parts.finishPar, `Par ${values.par}`);
  write(parts.finishBerries, values.berries);
  write(parts.finishArrived, `${values.arrived} home`);
  write(parts.finishBumps, values.bumps);
  for (const [part, star] of [['starFinish', 'finish'], ['starBerries', 'berries'], ['starPar', 'par']]) {
    parts[part].dataset.earned = String(values.stars[star]);
  }
  for (const [part, key] of [['padLeft', 'left'], ['padRight', 'right'], ['padSplit', 'split'], ['padGather', 'gather']]) {
    press(parts[part], values.held[key]);
  }
  const pressed = { demo: values.demo, bones: values.bones, pause: values.paused, sound: !values.quiet, lean: values.leaning, calm: values.calm };
  for (const [name, on] of Object.entries(pressed)) press(parts[`${name}Button`], Boolean(on));
}
