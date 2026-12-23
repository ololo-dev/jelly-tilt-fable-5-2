// The pause. The level waits when the player asks for it (a key, a button) and
// while the page is hidden. A pause by hand stays until the player ends it; a
// hidden page goes on by itself when it is seen again. What waiting means (the
// world, the clock, the music) is the caller's: it is told through `onChange`.

/**
 * @param {Document} document
 * @param {(waiting: boolean) => void} onChange  called when the game begins or ends to wait
 */
export function makePause(document, onChange) {
  const button = document.getElementById('pause');
  const card = document.getElementById('paused');
  let byHand = false;
  let hidden = false;

  function show() {
    document.body.dataset.paused = String(byHand);
    button.setAttribute('aria-pressed', String(byHand));
    card.hidden = !byHand;
  }

  function change(act) {
    const before = byHand || hidden;
    act();
    show();
    if ((byHand || hidden) !== before) onChange(byHand || hidden);
  }

  show();
  return {
    /** True while the level waits. */
    get on() {
      return byHand || hidden;
    },
    /** True while the player holds the pause. */
    get byHand() {
      return byHand;
    },
    /** The key or the button: pause, or go on. */
    toggle: () => change(() => { byHand = !byHand; }),
    /** End a pause by hand: the level is left, started again or taken on. */
    release: () => change(() => { byHand = false; }),
    /** The page was hidden, or is seen again. */
    hide: (now) => change(() => { hidden = Boolean(now); }),
  };
}
