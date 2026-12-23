// The leaderboard on the page: the tables, the name they call the player, and the
// sending of finished runs to the server that serves the game.

import { LEVELS } from '../rules/levels.js';
import { makeBoardClient } from './boardClient.js';
import { makeBoardScreen } from './boardScreen.js';
import { BOARD_ELEMENTS, NAME_ELEMENTS, elementsBy } from './elements.js';
import { makeNameAsk } from './nameAsk.js';
import { makeSender } from './sender.js';

/** The name is asked for this long after the first level finished by hand: the stars come first, seconds. */
const ASK_AFTER = 1.8;

/**
 * @param {Window} window
 * @param {ReturnType<import('./session.js').makeSession>} session
 * @param {ReturnType<import('./store.js').makeStore>} store
 * @param {{now: string, here: number, toLevel: () => void}} screens
 */
export function makeTables(window, session, store, screens) {
  const { document } = window;
  // The page's own fetch, asked for at each call: a page without one has its tables out of reach.
  const client = makeBoardClient((...args) => window.fetch(...args));
  const nameAsk = makeNameAsk(elementsBy(document, NAME_ELEMENTS), store);
  const place = document.getElementById('finish-place');
  const sender = makeSender(client, store, nameAsk, (line) => { place.textContent = line; });
  const board = makeBoardScreen(elementsBy(document, BOARD_ELEMENTS), LEVELS, client, store, {
    watch(index, run) {
      session.watchRun(index, run.recording, run.name);
      board.close();
      screens.toLevel();
    },
    rename: () => nameAsk.ask(() => board.refresh()),
  });
  let seen = null;
  let askIn = null;
  // How long to wait before a run that has just ended is sent: not at all, unless the name must be asked for first.
  function waitFor(result) {
    if (!result?.counted) return null;
    return store.name() || store.wasAsked() ? 0 : ASK_AFTER;
  }
  return {
    board,
    isBusy: () => board.isOpen() || nameAsk.isAsking(),
    open: () => board.open(screens.now === 'map' ? screens.here : session.index),
    /**
     * Called after the steps of a picture: a run that has just ended by hand is sent. The
     * first time, when the name has still to be asked for, the stars are shown first.
     */
    follow(dt) {
      if (session.result !== seen) {
        seen = session.result;
        sender.clear();
        askIn = waitFor(seen);
      }
      if (askIn === null) return;
      askIn -= dt;
      if (askIn > 0) return;
      askIn = null;
      sender.finished(seen, session.recording);
    },
  };
}
