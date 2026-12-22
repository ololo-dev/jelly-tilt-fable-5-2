// Level 11, "The Heavy Crossing": under the stone as singles, over the pit
// as one. A draught rises through the pit and lifts anything light out of
// the raft, so gather before boarding; then thorns on the far side.

export const level11 = {
  id: 11,
  name: 'The Heavy Crossing',
  // Two lines of ground; between them, from x = 22 to 34, the pit.
  ground: [
    [
      [0, 20], // top of the left wall
      [0, 7],
      [15.5, 7],
      [16.5, 6], // a basin a metre deep: the singles heap up against its far side
      [20.5, 6],
      [20.5, 7],
      [22, 7], // the edge of the pit
    ],
    [
      [34, 7], // the far edge
      [52, 7],
      [52, 20], // top of the right wall
    ],
  ],
  stones: [
    { x: 11.5, y: 8.3, width: 3, height: 12 }, // the hanging stone: the passage under it is 1.3 m high
    { x: 45, y: 7, width: 1, height: 12, opensFor: 4 }, // the gate: gives way to a blob of four
  ],
  startX: 3,
  flagX: 49,
  par: 38, // seconds
  berries: [[5, 7.5], [7, 7.5], [9, 7.5], [28, 6.9], [39.2, 9.4]],
  things: [
    // the raft: a tray that hangs below the edges of the pit
    { kind: 'platform', x: 22.3, y: 5.4, width: 5, height: 0.4, rim: 1, to: [28.7, 5.4], seconds: 6, rest: 3 },
    { kind: 'wind', x: 26, y: -6, width: 4, height: 18, push: [0, 13] }, // the draught in the pit
    { kind: 'thorns', x: 38, y: 7, width: 2.5, height: 0.4 },
  ],
  walkthrough: [
    { step: 0, tilt: 'right' }, // three berries, and the hanging stone stops a blob of four
    { step: 497, split: true }, // split: four singles roll under it
    { step: 1031, gather: 40 }, // they heap up in the basin: gather, for a single would be lifted out of the raft
    { step: 1784, bump: 60 }, // it is in: a bump out of the basin
    { step: 1845, tilt: 'right' }, // and roll off the edge into it
    { step: 2082, tilt: 'level' }, // and ride, with the world held level: the draught cannot lift a blob this heavy
    { step: 2847, bump: 60 }, // a bump out of the tray on the far side
    { step: 2908, tilt: 'right' },
    { step: 3116, bump: 60 }, // and one over the thorns, through the last berry
    { step: 3177, tilt: 'right' }, // lean on the gate, and on to the flag
  ],
};
