// Level 6, "The Slow Raft": platforms that move. A pillar that lifts up a
// cliff, then a tray that crosses a pit too wide to jump.

export const level6 = {
  id: 6,
  name: 'The Slow Raft',
  // Two lines of ground; between them, from x = 17 to 29, the pit.
  ground: [
    [
      [0, 16], // top of the left wall
      [0, 3],
      [9, 3], // foot of the cliff, 4 m high: the pillar stands here
      [9, 7],
      [12.5, 7],
      [13, 6.6], // a dip to wait in for the raft
      [14, 6.6],
      [14.5, 7],
      [17, 7], // the edge of the pit
    ],
    [
      [29, 7], // the far edge
      [40, 7],
      [40, 16], // top of the right wall
    ],
  ],
  startX: 3,
  flagX: 37,
  par: 34, // seconds
  berries: [[8.4, 5.5], [13.5, 7.1], [23, 6.8], [33, 7.5]],
  things: [
    // the pillar: it starts up at the top of the cliff and sinks until its top is level with the ground
    { kind: 'platform', x: 6, y: 2, width: 3, height: 5, to: [6, -2], seconds: 3, rest: 2 },
    // the raft: a tray that hangs below the edges of the pit
    { kind: 'platform', x: 17.3, y: 5.4, width: 5, height: 0.4, rim: 1, to: [23.7, 5.4], seconds: 6, rest: 3 },
  ],
  walkthrough: [
    { step: 0, tilt: 'right' }, // onto the pillar as it comes down, and up the cliff with it
    { step: 1130, tilt: 'level' },
    { step: 1191, tilt: 'left' }, // settle in the dip
    { step: 1400, tilt: 'level' },
    { step: 1530, tilt: 'right' },
    { step: 1576, tilt: 'level' },
    { step: 1651, tilt: 'right' }, // the raft is coming in: roll off the edge into it
    { step: 1965, tilt: 'level' }, // and ride, with the world held level
    { step: 2901, bump: 60 }, // out of the tray on the far side
    { step: 2962, tilt: 'right' },
  ],
};
