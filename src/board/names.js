// The names on the tables. A name is text: what was typed, kept letter for letter.

/** The name the house plays under: every table starts with its run, the level's walkthrough. */
export const HOUSE = 'Granny Pip';
/** The longest name the tables take, in characters. */
export const NAME_LENGTH = 12;

// Characters that cannot be seen or that turn the line around: no name is made of them.
const UNSEEN = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

/**
 * A name as the tables take it: what was typed without the blanks around it, 1 to 12
 * characters long.
 * @param {unknown} typed
 * @returns {string | null} the name, or null when it cannot be taken
 */
export function cleanName(typed) {
  if (typeof typed !== 'string' || UNSEEN.test(typed)) return null;
  const name = typed.trim();
  const length = [...name].length;
  return length >= 1 && length <= NAME_LENGTH ? name : null;
}
