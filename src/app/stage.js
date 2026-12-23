// The picture of the level that is open, sized to its canvas, and how much on the
// page moves by itself.

import { makeView, resizeView } from '../view/view.js';

/** Sharper than this buys nothing on a phone and costs frames. */
const MAX_PIXEL_RATIO = 2;

// Size the canvas to its place on the page, sharp but not sharper than needed.
function fit(window, canvas, view) {
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  canvas.width = Math.round(canvas.clientWidth * ratio);
  canvas.height = Math.round(canvas.clientHeight * ratio);
  canvas.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
  resizeView(view, canvas.clientWidth, canvas.clientHeight);
}

/**
 * The picture of the level that is open: made anew when another level opens.
 * @param {{less: boolean}} motion
 */
export function makeStage(window, canvas, session, motion) {
  const stage = {
    view: makeView(session.level, motion.less),
    fit: () => fit(window, canvas, stage.view),
    renew() {
      stage.view = makeView(session.level, motion.less);
      stage.fit();
    },
  };
  return stage;
}

/**
 * How much moves by itself. Less motion is what the device asks for, until the player
 * chooses in the game; the choice is kept.
 */
export function makeMotion(window, store) {
  const { document } = window;
  const asksForLess = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const motion = {
    less: store.lessMotion() ?? asksForLess(),
    /** Write the choice on the page: the switch, and the page's own animations. */
    show() {
      document.body.dataset.motion = motion.less ? 'less' : 'full';
      document.getElementById('motion').setAttribute('aria-checked', String(motion.less));
    },
    toggle() {
      motion.less = !motion.less;
      store.setLessMotion(motion.less);
      motion.show();
    },
  };
  motion.show();
  return motion;
}
