// What the keys and buttons of the page can ask for, and which button asks for what.

import { resetView } from '../view/view.js';
import { bindKeys, bindPad } from './input.js';

/** Which command each button of the page gives, by the button's id. */
export const BUTTONS = {
  restart: 'restart',
  again: 'restart',
  demo: 'demo',
  next: 'next',
  level: 'map',
  'to-map': 'map',
  'finish-map': 'map',
  'finish-board': 'board',
  'map-board': 'board',
  'options-open': 'options',
  'map-options': 'options',
  motion: 'motion',
  music: 'music',
  sounds: 'sounds',
  pause: 'pause',
  resume: 'pause',
  forget: 'forget',
  'confirm-no': 'keep',
  'confirm-yes': 'forgetAll',
};

/** The one control that forgets everything, after asking. */
export function makeForgetting(document, session, store, screens) {
  const question = document.getElementById('confirm');
  const close = () => { question.hidden = true; };
  return {
    isAsking: () => !question.hidden,
    ask() {
      question.hidden = false;
      document.getElementById('confirm-no').focus();
    },
    close,
    forget() {
      store.clear();
      session.forget();
      close();
      screens.toMap();
    },
  };
}

// What changes the level that is open. A pause by hand ends with each of them: the level is left,
// started again or handed over.
function levelCommands({ session, stage, screens, pause }) {
  const released = (act) => () => {
    pause.release();
    act();
  };
  return {
    restart: released(() => {
      session.restart();
      resetView(stage.view);
    }),
    demo: released(() => {
      session.toggleDemo();
      if (session.mode === 'demo') resetView(stage.view);
    }),
    next: released(() => {
      if (session.hasNext() && session.goTo(session.index + 1)) screens.toLevel();
    }),
    map: released(() => screens.toMap()),
  };
}

/**
 * Every command by its name.
 * @param {object} game  the parts of the running game: session, stage, screens, forgetting, tables, motion, audio, pause
 * @returns {Record<string, () => void>}
 */
export function commandsFor(game) {
  const { stage, forgetting, tables, motion, audio, pause } = game;
  return {
    ...levelCommands(game),
    board: () => tables.open(),
    options: () => { stage.options.hidden = !stage.options.hidden; },
    motion() {
      motion.toggle();
      stage.view.calm = motion.less;
    },
    music: () => audio.toggle('music'),
    sounds: () => audio.toggle('sounds'),
    pause: () => pause.toggle(),
    forget: () => forgetting.ask(),
    keep: () => forgetting.close(),
    forgetAll: () => forgetting.forget(),
  };
}

/**
 * Keys, touch controls and buttons: everything the player can press.
 * @param {() => boolean} isPlaying  false while the keys belong to something else: the map, a question
 */
export function bindPage(window, controls, commands, isPlaying) {
  const { document } = window;
  bindKeys(window, controls, (command) => commands[command](), isPlaying);
  for (const what of ['left', 'right', 'split', 'gather']) bindPad(document.getElementById(`pad-${what}`), controls, what);
  for (const [id, command] of Object.entries(BUTTONS)) document.getElementById(id).addEventListener('click', commands[command]);
}
