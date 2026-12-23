// The readouts around the canvas: the clock, the berries, how many blobs are
// left, the little map, the charge of the bump, the lit controls, the hint and
// the card after the level. readout.js says what each of them shows; the HUD
// writes it to the page, and only when something shown has changed.

import { STARS } from '../rules/stars.js';
import { mapOf, readoutOf } from './readout.js';

function flag(element, name, on) {
  if (on) element.setAttribute(name, '');
  else element.removeAttribute(name);
}

/** How each shown value gets onto the page. `el` holds the page's elements by role. */
const WRITERS = {
  mode(el, value) {
    el.root.dataset.mode = value;
    el.demo.setAttribute('aria-pressed', String(value === 'demo'));
  },
  level(el, value, session) {
    const map = mapOf(session.level);
    el.map.setAttribute('viewBox', map.viewBox);
    el.mapGround.setAttribute('d', map.ground);
    el.mapFlag.setAttribute('d', map.flag);
    el.levelNumber.textContent = String(session.level.id);
    el.levelName.textContent = session.level.name;
  },
  time(el, value) {
    el.time.textContent = value;
    el.finishTime.textContent = value;
  },
  berries(el, value) {
    el.berries.textContent = value;
    el.finishBerries.textContent = value;
  },
  left: (el, value) => { el.left.textContent = value; },
  home(el, value) {
    el.home.textContent = value;
    el.finishHome.textContent = value;
  },
  dots: (el, value) => el.mapBlobs.setAttribute('d', value),
  charge(el, value) {
    el.charge.style.setProperty('--charge', value);
    el.charge.setAttribute('aria-valuenow', String(Math.round(value * 100)));
    flag(el.charge, 'data-on', value > 0);
    flag(el.charge, 'data-full', value >= 1);
  },
  held(el, value) {
    const held = value.split(' ');
    flag(el.padLeft, 'data-held', held.includes('left'));
    flag(el.padRight, 'data-held', held.includes('right'));
    flag(el.padSplit, 'data-held', held.includes('split'));
    flag(el.padGather, 'data-held', held.includes('gather'));
  },
  finished: (el, value) => { el.finish.hidden = !value; },
  next: (el, value) => { el.next.hidden = !value; },
  bumps: (el, value) => { el.finishBumps.textContent = value; },
  hint: (el, value) => { el.root.dataset.hint = value; },
  title: (el, value) => { el.finishTitle.textContent = value; },
  stars(el, value) {
    el.finishStars.dataset.earned = String([...value].filter((star) => star === '1').length);
    STARS.forEach((star, i) => flag(el[`star${i}`], 'data-earned', value[i] === '1'));
  },
  par: (el, value) => { el.finishPar.textContent = value; },
  note: (el, value) => { el.finishNote.textContent = value; },
};

/**
 * @param {Record<string, any>} el  the page's elements by role: see HUD_ELEMENTS in game.js
 */
export function makeHud(el) {
  const shown = {};
  return {
    /** Bring the page up to date with the session. */
    update(session, held) {
      const readout = readoutOf(session, held);
      for (const key of Object.keys(WRITERS)) {
        if (shown[key] === readout[key]) continue;
        shown[key] = readout[key];
        WRITERS[key](el, readout[key], session);
      }
    },
  };
}
