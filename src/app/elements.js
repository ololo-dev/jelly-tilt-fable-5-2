// The elements of the page that the game writes to, by the role they play. The
// ids are those of index.html; nothing else in the game knows them by heart.

/** What the readouts write to. */
export const HUD_ELEMENTS = {
  time: 'time',
  levelNumber: 'level-number',
  levelName: 'level-name',
  berries: 'berries',
  left: 'left',
  home: 'home',
  map: 'minimap',
  mapGround: 'minimap-ground',
  mapFlag: 'minimap-flag',
  mapBlobs: 'minimap-blobs',
  charge: 'charge',
  padLeft: 'pad-left',
  padRight: 'pad-right',
  padSplit: 'pad-split',
  padGather: 'pad-gather',
  demo: 'demo',
  finish: 'finish',
  finishTitle: 'finish-title',
  finishTime: 'finish-time',
  finishBerries: 'finish-berries',
  finishHome: 'finish-home',
  finishBumps: 'finish-bumps',
  finishStars: 'finish-stars',
  star0: 'star-0',
  star1: 'star-1',
  star2: 'star-2',
  finishPar: 'finish-par',
  finishNote: 'finish-note',
  next: 'next',
};

/** The map of the world. */
export const MAP_ELEMENTS = { root: 'map', scenery: 'map-scenery', places: 'map-places', total: 'map-total' };

/** The tables. */
export const BOARD_ELEMENTS = {
  root: 'board',
  tabLevel: 'board-tab-level',
  tabWorld: 'board-tab-world',
  prev: 'board-prev',
  next: 'board-next',
  title: 'board-title',
  rows: 'board-rows',
  own: 'board-own',
  note: 'board-note',
  name: 'board-name',
  rename: 'board-rename',
  close: 'board-close',
};

/** The question for a name. */
export const NAME_ELEMENTS = { root: 'name-ask', form: 'name-form', input: 'name-input', error: 'name-error', later: 'name-later' };

/** What is laid over the game and is away when it starts. */
export const OVERLAYS = ['confirm', 'board', 'name-ask', 'options'];

/** The page's elements for a list of roles. @param {Record<string, string>} ids  role: id */
export function elementsBy(document, ids) {
  return Object.fromEntries(Object.entries(ids).map(([role, id]) => [role, document.getElementById(id)]));
}
