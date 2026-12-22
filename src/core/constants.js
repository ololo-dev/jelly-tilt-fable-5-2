// The numbers of the brief. Metres, seconds, x right, y up.

export const STEP_RATE = 120; // fixed steps in a second
export const STEP_SECONDS = 1 / STEP_RATE;

export const GRAVITY = 10; // m/s²
export const MAX_TILT_DEGREES = 30;
export const TILT_SECONDS = 0.5; // level to full tilt, and back

export const BUMP_CHARGE_SECONDS = 0.5; // both tilts held this long: full charge
export const BUMP_SPEED = 7; // m/s off the ground at full charge

export const BLOB_DIAMETER = 1;
export const FINISH_DISTANCE = 1; // from the flag

export const BERRY_RADIUS = 0.2;
export const LOST_DEPTH = 10; // below the lowest ground of a level
