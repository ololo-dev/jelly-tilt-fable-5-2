// The screens the checks open the game on.

export const LEVEL_1 = { query: '?level=1' };

/** A small phone, upright and on its side, and a desktop: each opens level 1. */
export const PHONE = { width: 375, height: 667, touch: true, ...LEVEL_1 };
export const PHONE_ON_ITS_SIDE = { width: 667, height: 375, touch: true, ...LEVEL_1 };
export const DESKTOP = { width: 1280, height: 720, ...LEVEL_1 };

/** A tall phone; the check says what it opens. */
export const TALL_PHONE = { width: 375, height: 812, touch: true };
