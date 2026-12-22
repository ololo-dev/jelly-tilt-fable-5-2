// The map: every level in order, with its name, whether it is open, and
// the stars and the best time earned on it.

import { isOpen } from '../core/progress.js';

/** What the map says about each level, as plain values. */
export function mapEntries(session) {
  return session.levels.map((level, index) => {
    const kept = session.progress[level.id];
    return {
      index,
      number: level.id,
      name: level.name,
      open: isOpen(session.progress, session.levels, index),
      stars: kept?.stars ?? 0,
      best: kept?.best ?? null,
      watched: Boolean(kept) && kept.best === null, // finished by the demo only
    };
  });
}

function bestText(entry) {
  if (!entry.open) return 'Closed';
  if (entry.best !== null) return `${entry.best.toFixed(2)} s`;
  return entry.watched ? 'Demo only' : 'No time yet';
}

function tile(entry) {
  const state = entry.open ? '' : ' disabled';
  const stars = entry.stars === 1 ? '1 star' : `${entry.stars} stars`;
  return (
    `<li><button type="button" class="tile" data-level="${entry.index}" aria-label="Level ${entry.number}, ${entry.name}, ${stars}, ${bestText(entry)}"${state}>` +
    `<b class="tile-number">${entry.number}</b><span class="tile-name">${entry.name}</span>` +
    `<span class="stars" data-stars="${entry.stars}"><i></i><i></i><i></i></span>` +
    `<span class="tile-best">${bestText(entry)}</span></button></li>`
  );
}

/** The tiles of the map as markup. */
export function mapMarkup(entries) {
  return entries.map(tile).join('');
}

/** Put the map on the page; the list is only rebuilt when it says something new. */
export function showMap(list, entries) {
  const markup = mapMarkup(entries);
  if (list.dataset.shown === markup) return;
  list.dataset.shown = markup;
  list.innerHTML = markup;
}

/** Call `open(index)` when a tile of the map is pressed. */
export function bindMap(list, open) {
  list.addEventListener('click', (event) => {
    const picked = event.target.closest('[data-level]');
    if (picked) open(Number(picked.dataset.level));
  });
}
