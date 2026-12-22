// The numbers of the brief. Lengths in metres, time in seconds, angles in radians.

/** Fixed steps per second: the only clock the rules know. */
export const STEP_HZ = 240;
/** Length of one fixed step. */
export const DT = 1 / STEP_HZ;

/** Gravity, straight down while the world is level. */
export const GRAVITY = 10;

/** The world tilts up to 30 degrees either way. */
export const MAX_TILT = Math.PI / 6;
/** A held side swings the world from level to full tilt in this long. */
export const TILT_TIME = 0.5;

/** Both sides held together charge the bump; it is full after this long. */
export const CHARGE_TIME = 0.5;
/** A full-charge bump throws a grounded blob up at this speed. */
export const BUMP_SPEED = 7;
/** Shorter holds than this share of a full charge are key rollover, not a bump. */
export const MIN_CHARGE = 0.1;

/** A blob that comes this close to the flag has arrived. */
export const FLAG_REACH = 1;
/** Height of the flag pole above the ground it stands on. */
export const FLAG_HEIGHT = 2;

/** A single blob is this wide at rest; a blob of size n has n times its body. */
export const BLOB_DIAMETER = 1;

/** A berry is eaten when a blob's skin comes this close to its middle. */
export const BERRY_RADIUS = 0.2;

/** A blob that falls this far below the lowest ground of its level is lost. */
export const LOST_DEPTH = 10;
/** When the last blob is lost the level starts over after this long, seconds. */
export const START_OVER_AFTER = 1.2;
