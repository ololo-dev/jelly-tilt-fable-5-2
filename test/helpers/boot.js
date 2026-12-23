// A page for the tests of the game: the whole game started on a stand-in window, and
// the things a test does to it again and again.

import { startGame } from '../../src/app/game.js';
import { fakeServer, fakeStorage } from './fakeBoard.js';
import { fakeWindow } from './fakePage.js';

/** Start the game on a stand-in page and run it for a while at a given frame rate. */
export function boot(search = '?level=1', storage = undefined, server = undefined, prepare = () => {}) {
  const window = fakeWindow(search);
  window.localStorage = storage;
  if (server) window.fetch = server.fetch;
  prepare(window);
  const game = startGame(window);
  let frames = 0;
  // Frame times are whole multiples of 1/240 s, so the steps taken can be counted exactly.
  const play = (seconds, fps = 60) => {
    for (let frame = 0; frame < seconds * fps; frame++) window.runFrame((frames += 240 / fps) / 240);
  };
  window.runFrame(0);
  return { window, game, play, el: (id) => window.document.getElementById(id) };
}

/** Pick a level on the map, the way a click on its place does. */
export function pick(page, level, disabled = false) {
  const button = { disabled, dataset: { level: String(level) } };
  page.el('map-places').fire('click', { target: { closest: () => button } });
}

/** Level 1 by hand: right to the ledge, a full bump, right to the flag. */
export function playLevelOneByHand(page) {
  page.window.fire('keydown', { code: 'ArrowRight' });
  page.play(7);
  page.window.fire('keydown', { code: 'ArrowLeft' });
  page.play(0.5);
  page.window.fire('keyup', { code: 'ArrowLeft' });
  page.play(5);
  page.window.fire('keyup', { code: 'ArrowRight' });
}

/** The places of the map, as the markup of each. */
export const placesOf = (page) => page.el('map-places').innerHTML.split('<li').slice(1);

/** Level 1 finished by hand on a page that has a server behind it; the stars have been shown. */
export function finishedWithServer(kept = {}) {
  const server = fakeServer();
  const storage = fakeStorage(kept);
  const page = boot('', storage, server);
  pick(page, 1);
  playLevelOneByHand(page);
  page.play(2.5);
  return { page, server, storage };
}

export const giveName = (page, name) => {
  page.el('name-input').value = name;
  page.el('name-form').fire('submit');
};

/** The rows of the open table, as the markup of each. */
export const rowsOf = (page) => page.el('board-rows').innerHTML.split('<li').slice(1);
