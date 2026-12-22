// Level 2, "The Hanging Stone": eat, split to pass under the stone, gather
// in the hollow, bump up the ledge, jump the pit, lean on the gate.

export const level2 = {
  id: 2,
  name: 'The Hanging Stone',
  // Two lines of ground; between them, from x = 38 to 42, a pit drops out of the level.
  ground: [
    [
      [0, 14], // top of the left wall
      [0, 3],
      [22, 3], // the berry run, and the floor under the hanging stone
      [24, 2], // down into the hollow
      [28, 2], // foot of the ledge
      [28, 4], // top of the ledge, 2 m up
      [38, 4], // the edge of the pit
    ],
    [
      [42, 4], // the far edge of the pit
      [56, 4],
      [56, 14], // top of the right wall
    ],
  ],
  stones: [
    { x: 16, y: 4.3, width: 4, height: 12 }, // the hanging stone: the passage under it is 1.3 m high
    { x: 48, y: 4, width: 1, height: 12, opensFor: 6 }, // the gate: gives way to a blob of six
  ],
  startX: 3,
  flagX: 53,
  par: 32, // seconds
  berries: [[5, 3.5], [7, 3.5], [9, 3.5], [11, 3.5], [13, 3.5], [14.5, 3.5]],
  walkthrough: [
    { step: 0, tilt: 'right' }, // eat along the run, up against the hanging stone: too big to pass
    { step: 801, split: true }, // seven singles roll under it and down into the hollow
    { step: 1458, gather: 74 },
    { step: 1653, bump: 60 }, // up the ledge
    { step: 1714, tilt: 'right' },
    { step: 2486, bump: 60 }, // over the pit
    { step: 2547, tilt: 'right' }, // lean on the gate, and on to the flag
  ],
};
