// The tables on the page: the ten best runs of a level, or the ten best names of the
// world, fetched from the server each time they are opened and every few seconds
// while they stay open, so a run finished on another device shows up by itself.

import { ROWS } from '../board/tables.js';
import { escapeText, starsMarkup } from './mapScreen.js';
import { formatTime } from './readout.js';
import { OUT_OF_REACH } from './sender.js';

/** How often an open table is fetched again, seconds. */
const REFRESH = 4;

const WATCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';

const CELLS = {
  // A run of a level: its stars, its time, and a button to watch it.
  level: (row) => `${starsMarkup(row.stars)}<span class="row-time">${formatTime(row.time)}</span>`
    + `<button class="row-watch" type="button" data-watch="${escapeText(row.name)}" aria-label="Watch the run of ${escapeText(row.name)}">${WATCH}</button>`,
  // A name in the world: all its stars, the sum of its best times.
  world: (row) => `<span class="row-total"><i></i>${row.stars}</span><span class="row-time">${formatTime(row.time)}</span><span class="row-levels">${row.levels} lv</span>`,
};

/** One row of a table. The name is text: it is shown letter for letter. */
export function rowMarkup(row, tab, ownName) {
  return `<li class="board-row"${row.name === ownName ? ' data-own' : ''}><span class="row-place">${row.place}</span>`
    + `<span class="row-name">${escapeText(row.name)}</span>${CELLS[tab](row)}</li>`;
}

/** The player's own row under the table, when it is not among the rows shown. */
export function ownMarkup(table, tab, ownName) {
  return table.own && table.own.place > ROWS ? rowMarkup(table.own, tab, ownName) : '';
}

// What stands in place of a table that is not there.
function noteOf(data) {
  if (data === undefined) return 'Fetching the tables…';
  return data === null ? OUT_OF_REACH : '';
}

// Write the open table to the page.
function drawBoard(el, state, level, name) {
  const { tab, data } = state;
  const table = data?.[tab];
  el.root.dataset.tab = tab;
  el.tabLevel.setAttribute('aria-selected', String(tab === 'level'));
  el.tabWorld.setAttribute('aria-selected', String(tab === 'world'));
  el.title.textContent = tab === 'level' ? `${level.id} · ${level.name}` : 'The whole world';
  el.rows.innerHTML = table ? table.rows.map((row) => rowMarkup(row, tab, name)).join('') : '';
  el.own.innerHTML = table ? ownMarkup(table, tab, name) : '';
  el.note.textContent = state.note || noteOf(data);
  el.name.textContent = name ?? 'nobody yet';
  el.rename.textContent = name ? 'Change' : 'Give a name';
}

/**
 * @param {Record<string, any>} el  the elements of the tables: root, tabLevel, tabWorld, prev, next, title, rows, own, note, name, rename, close
 * @param {import('../rules/levels.js').Level[]} levels
 * @param {ReturnType<import('./boardClient.js').makeBoardClient>} client
 * @param {ReturnType<import('./store.js').makeStore>} store
 * @param {{watch: (index: number, run: object) => void, rename: () => void}} actions
 */
export function makeBoardScreen(el, levels, client, store, actions) {
  const state = { tab: 'level', index: 0, data: undefined, asked: 0, fetchedAt: -Infinity, note: '' };

  const draw = () => drawBoard(el, state, levels[state.index], store.name());

  async function refresh() {
    const asked = ++state.asked;
    const data = await client.tables(levels[state.index].id, store.name() ?? '');
    if (asked !== state.asked) return;
    state.data = data;
    draw();
  }

  function show(change) {
    Object.assign(state, { note: '', data: undefined }, change);
    draw();
    return refresh();
  }

  async function watch(name) {
    const run = await client.run(levels[state.index].id, name);
    if (run) return actions.watch(state.index, run);
    state.note = 'That run is out of reach.';
    return draw();
  }

  const step = (by) => show({ index: (state.index + by + levels.length) % levels.length });
  el.tabLevel.addEventListener('click', () => show({ tab: 'level' }));
  el.tabWorld.addEventListener('click', () => show({ tab: 'world' }));
  el.prev.addEventListener('click', () => step(-1));
  el.next.addEventListener('click', () => step(1));
  el.rename.addEventListener('click', () => actions.rename());
  el.rows.addEventListener('click', (event) => {
    const button = event.target.closest('[data-watch]');
    if (button) watch(button.dataset.watch);
  });

  const screen = {
    isOpen: () => !el.root.hidden,
    /** Open the tables at a level, counted from 0. */
    open(index) {
      el.root.hidden = false;
      return show({ index, tab: 'level' });
    },
    close() {
      el.root.hidden = true;
      state.asked++;
    },
    /** Fetch the table again: the name changed, or time has passed. */
    refresh,
    /** Called with every picture: an open table is fetched again every few seconds. */
    tick(now) {
      if (!screen.isOpen() || now - state.fetchedAt < REFRESH) return;
      state.fetchedAt = now;
      refresh();
    },
  };
  el.close.addEventListener('click', screen.close);
  return screen;
}
