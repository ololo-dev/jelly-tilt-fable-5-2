// Asks the player for the name the tables will call them. It is asked once, by
// itself, after the first level finished by hand; the player can change it later.

import { cleanName, HOUSE, NAME_LENGTH } from '../board/names.js';

/** Why a name that was typed is not taken, or '' when it is. */
export function refusalOf(typed) {
  const name = cleanName(typed);
  if (name === null) return `A name has 1 to ${NAME_LENGTH} characters.`;
  return name === HOUSE ? `${HOUSE} is the name of the house.` : '';
}

/**
 * @param {{root: any, form: any, input: any, error: any, later: any}} el  the dialog's elements
 * @param {ReturnType<import('./store.js').makeStore>} store
 */
export function makeNameAsk(el, store) {
  let answer = () => {};

  function close(name) {
    store.setAsked();
    el.root.hidden = true;
    answer(name);
  }

  el.form.addEventListener('submit', (event) => {
    event.preventDefault();
    const refusal = refusalOf(el.input.value);
    el.error.textContent = refusal;
    if (refusal) return;
    const name = cleanName(el.input.value);
    store.setName(name);
    close(name);
  });
  el.later.addEventListener('click', () => close(null));

  return {
    isAsking: () => !el.root.hidden,
    /**
     * Ask for a name with the device's own keyboard.
     * @param {(name: string | null) => void} [then]  told the name, or null when the player put it off
     */
    ask(then = () => {}) {
      answer = then;
      el.input.value = store.name() ?? '';
      el.error.textContent = '';
      el.root.hidden = false;
      el.input.focus();
    },
  };
}
