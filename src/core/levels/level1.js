// Level 1, "First Hills": the twelve points of the brief.

export const level1 = {
  id: 1,
  name: 'First Hills',
  // One line of ground: straight lines through the twelve points, solid underneath.
  ground: [[
    [0, 8], // A  top of the left wall
    [0, 2], // B
    [8, 2], // C
    [14, 0.5], // D  the dip
    [20, 0.5], // E
    [26, 2], // F
    [30, 2], // G  foot of the ledge
    [30, 3.2], // H  top of the ledge
    [38, 3.2], // I
    [44, 1.7], // J
    [50, 1.7], // K
    [50, 8], // L  top of the right wall
  ]],
  startX: 3,
  flagX: 47,
  par: 22, // seconds
  // Five berries, each half a metre above the ground.
  berries: [[11, 1.75], [17, 1], [23, 1.75], [34, 3.7], [41, 2.95]],
  // Recorded tilts and bumps, each at its own step (120 steps a second).
  walkthrough: [
    { step: 0, tilt: 'right' }, // down into the dip and up again, eating; stopped by the ledge
    { step: 1241, bump: 60 }, // a full bump at the foot of the ledge
    { step: 1302, tilt: 'right' }, // over it and on to the flag
  ],
};
