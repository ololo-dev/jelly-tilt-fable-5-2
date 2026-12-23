// The map on the page: the picture of the world from src/view/mapArt.js with a
// button for every level standing in it. A level that is open is started from
// here; a closed one is not. Markup is built as text, so it can be read in tests.

import { totalStars } from '../rules/progress.js';
import { landmarkArt, landmarkOf, layoutMap, pathStretches, sceneryOf, signpostsOf } from '../view/mapArt.js';
import { regionOf } from '../view/regions.js';
import { formatTime } from './readout.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Text made safe to stand in markup: it is shown letter for letter. */
export function escapeText(text) {
  return String(text).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

/** A row of three stars, the first `count` of them earned. */
export function starsMarkup(count) {
  return `<span class="stars-row" data-stars="${count}" aria-hidden="true">${'<i></i>'.repeat(3)}</span>`;
}

/**
 * How a level stands on the map: 'closed' (not reached), 'open' (reached, not finished),
 * 'passed' (seen finished in demo mode) or 'done' (finished by hand).
 */
export function stateOf(index, progress, opened) {
  const best = progress.levels[index + 1];
  if (best) return best.time === null ? 'passed' : 'done';
  return index < opened ? 'open' : 'closed';
}

const SAID = { closed: 'closed', open: 'open', passed: 'open, watched in demo mode', done: 'finished' };

function labelOf(level, state, best) {
  const earned = state === 'done' ? `, ${best.stars} of 3 stars, best time ${formatTime(best.time)} seconds` : '';
  return `Level ${level.id}, ${level.name}, in ${regionOf(level.id).name}: ${SAID[state]}${earned}`;
}

// Dollop, sitting on the level where the player is now.
const HERE = '<span class="place-here" aria-hidden="true"><svg viewBox="0 0 32 32"><path class="here-body" d="M16 5c7 0 12 5 12 11.5 0 6-5 9.5-12 9.5S4 22.5 4 16.5C4 10 9 5 16 5z"/><circle class="here-eye" cx="12" cy="15" r="2"/><circle class="here-eye" cx="20" cy="15" r="2"/><path class="here-smile" d="M13 20c2 1.6 4 1.6 6 0"/></svg></span>';

/** The button of one level, standing at its place. */
export function placeMarkup(level, place, state, best, here, isLast) {
  const time = state === 'done' ? formatTime(best.time) : '';
  return `<li style="left:${place.x.toFixed(1)}px;top:${place.y.toFixed(1)}px">${here ? HERE : ''}`
    + `<button class="place" type="button" data-level="${level.id}" data-state="${state}"${here ? ' data-here' : ''}${state === 'closed' ? ' disabled' : ''} aria-label="${escapeText(labelOf(level, state, best))}">`
    + `<span class="place-token"><svg viewBox="0 0 48 48" aria-hidden="true">${landmarkArt(landmarkOf(level, isLast))}</svg><b class="place-number">${level.id}</b></span>`
    + `<span class="place-name">${escapeText(level.name)}</span>`
    + `${starsMarkup(best?.stars ?? 0)}<span class="place-time">${time}</span></button></li>`;
}

// The path, stretch by stretch: travelled as far as the last open level, then only hinted at.
function pathMarkup(layout, opened) {
  return pathStretches(layout.places)
    .map((d, i) => `<path class="map-path" d="${d}"${i + 1 < opened ? ' data-travelled' : ''}/>`)
    .join('');
}

// Mist over the rows no open level stands in: the part of the world not yet reached.
function mistMarkup(layout, opened) {
  const reached = layout.places[opened - 1].row;
  if (reached >= layout.rows - 1) return '';
  const upTo = layout.places[opened - 1].y - 0.5 * layout.cell.h;
  return `<rect class="map-mist" x="0" y="0" width="${layout.width}" height="${Math.max(0, upTo).toFixed(1)}"/>`;
}

/** Which way an arrow key walks the path. */
const ALONG = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

/**
 * @param {{root: any, scenery: any, places: any, total: any}} el  the map's elements
 * @param {import('../rules/levels.js').Level[]} levels
 * @param {(index: number) => void} onPick  a level was picked, counted from 0
 */
export function makeMapScreen(el, levels, onPick) {
  el.places.addEventListener('click', (event) => {
    const button = event.target.closest('[data-level]');
    if (button && !button.disabled) onPick(Number(button.dataset.level) - 1);
  });
  // The arrow keys walk along the path, from one open level to the next.
  el.places.addEventListener('keydown', (event) => {
    const open = [...el.places.querySelectorAll('.place:not([disabled])')];
    const to = open[open.indexOf(event.target) + (ALONG[event.key] ?? 0)];
    if (!to || to === event.target) return;
    event.preventDefault();
    to.focus();
  });
  return {
    /**
     * Draw the map on a screen of this size.
     * @param {import('../rules/progress.js').Progress} progress
     * @param {number} here  the level the player is at, counted from 0
     * @param {number} opened  how many levels are open
     */
    show(progress, here, opened, width, height) {
      const layout = layoutMap(levels.length, width, height);
      el.root.style.setProperty('--cell', `${layout.cell.w.toFixed(1)}px`);
      el.root.style.setProperty('--token', `${layout.token.toFixed(1)}px`);
      el.scenery.setAttribute('viewBox', `0 0 ${width} ${height}`);
      // The signposts of the regions stand on the path and out of the mist: all three can be read from the start.
      el.scenery.innerHTML = sceneryOf(layout) + pathMarkup(layout, opened) + mistMarkup(layout, opened) + signpostsOf(layout);
      el.places.innerHTML = levels.map((level, i) => placeMarkup(
        level, layout.places[i], stateOf(i, progress, opened), progress.levels[level.id], i === here, i === levels.length - 1,
      )).join('');
      el.total.textContent = `${totalStars(progress)}/${levels.length * 3}`;
      el.places.querySelector('[data-here]')?.focus();
    },
  };
}
