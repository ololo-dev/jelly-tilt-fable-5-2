// What is on the page: the map of the world, or the level that is open.

import { LEVELS } from '../rules/levels.js';
import { MAP_ELEMENTS, elementsBy } from './elements.js';
import { makeMapScreen } from './mapScreen.js';

/**
 * @param {Document} document
 * @param {ReturnType<import('./session.js').makeSession>} session
 * @param {{renew: () => void}} stage
 * @param {{releaseAll: () => void}} controls
 */
export function makeScreens(document, session, stage, controls) {
  const el = elementsBy(document, MAP_ELEMENTS);
  const map = makeMapScreen(el, LEVELS, (index) => {
    if (session.pick(index)) screens.toLevel();
  });
  const screens = {
    /** @type {'map' | 'level'} */
    now: 'level',
    /** The level the player stands at on the map, counted from 0. */
    here: session.index,
    draw() {
      if (screens.now === 'map') map.show(session.progress, screens.here, session.opened, el.root.clientWidth, el.root.clientHeight);
    },
    toMap() {
      controls.releaseAll();
      session.leaveRun();
      screens.here = session.whereNow();
      show('map');
      screens.draw();
    },
    /** Show the level the session has open. */
    toLevel() {
      stage.renew();
      show('level');
    },
  };

  function show(what) {
    screens.now = what;
    document.body.dataset.screen = what;
    el.root.hidden = what !== 'map';
  }
  return screens;
}
