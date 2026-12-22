// Level 3, "Drumskin Hollow": the drums. A small one to drop onto, a big
// one under a berry and a cliff, and one across the floor of the hollow.

export const level3 = {
  id: 3,
  name: 'Drumskin Hollow',
  // The drums are set into the ground: each lies in a bed half a metre deep.
  ground: [
    [
      [0, 14], // top of the left wall
      [0, 4],
      [6, 4], // a step down onto the first drum
      [6, 3],
      [7, 3],
      [7, 2.5],
      [10, 2.5],
      [10, 3],
      [13.5, 3],
      [13.5, 2.5], // the big drum lies at the foot of the cliff
      [17, 2.5],
      [17, 6.5], // the cliff, 3.5 m high: a bump alone does not reach
      [25, 6.5], // the edge of the hollow
      [25, 1.5],
      [32, 1.5], // the far side of the hollow, lower than the near one
      [32, 5],
      [40, 5],
      [40, 14], // top of the right wall
    ],
  ],
  startX: 3,
  flagX: 37,
  par: 25, // seconds
  berries: [[9.5, 3.9], [16.3, 6.2], [24.2, 7], [28.5, 4.5]],
  things: [
    { kind: 'bouncer', x: 7, y: 2.5, width: 3, height: 0.5, bounce: 1.3 },
    { kind: 'bouncer', x: 13.5, y: 2.5, width: 3.5, height: 0.5, bounce: 2.4 },
    { kind: 'bouncer', x: 25, y: 1.5, width: 7, height: 0.5, bounce: 2.4 },
  ],
  walkthrough: [
    { step: 0, tilt: 'right' }, // off the step onto the first drum, and on to the cliff
    { step: 754, tilt: 'level' },
    { step: 905, bump: 60 }, // one bump on the big drum: every bounce is higher than the last
    { step: 1559, tilt: 'right' }, // high enough: over the cliff and down into the hollow
    { step: 2002, tilt: 'level' },
    { step: 2153, bump: 60 }, // the same again on the drum in the hollow
    { step: 2216, tilt: 'right' },
  ],
};
