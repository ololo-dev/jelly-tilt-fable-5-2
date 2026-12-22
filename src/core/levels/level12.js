// Level 12, "Plum Summit": the way up, past everything met so far. A drum
// up the first cliff, thorns to jump, a stone to split for, a draught to
// float over the pit on, a pillar to ride as one, and a gate at the top.

export const level12 = {
  id: 12,
  name: 'Plum Summit',
  // Two lines of ground; between them, from x = 38 to 43, a pit with wind rising out of it.
  ground: [
    [
      [0, 22], // top of the left wall
      [0, 3],
      [11.5, 3],
      [11.5, 2.5], // the drum, in its bed at the foot of the first cliff
      [15.5, 2.5],
      [15.5, 6.5], // the first cliff, 3.5 m high
      [38, 6.5], // thorns, then the hanging stone, then the edge of the pit
    ],
    [
      [43, 6.5], // the far edge
      [54, 6.5], // the pillar stands here, at the foot of the last cliff
      [54, 10.5],
      [67, 10.5],
      [67, 22], // top of the right wall
    ],
  ],
  stones: [
    { x: 30.5, y: 7.8, width: 3, height: 12 }, // the hanging stone: the passage under it is 1.3 m high
    { x: 60, y: 10.5, width: 1, height: 12, opensFor: 6 }, // the gate: gives way to a blob of six
  ],
  startX: 3,
  flagX: 64,
  par: 48, // seconds
  berries: [[5, 3.5], [7, 3.5], [9, 3.5], [13.5, 6], [25.2, 9], [40.5, 7.4], [56, 11]],
  things: [
    { kind: 'bouncer', x: 11.5, y: 2.5, width: 4, height: 0.5, bounce: 2.4 },
    { kind: 'thorns', x: 24, y: 6.5, width: 2.5, height: 0.4 },
    { kind: 'wind', x: 38, y: -4, width: 5, height: 14, push: [0, 13] }, // the draught over the pit
    // the pillar: it starts up at the top of the cliff and sinks until its top is level with the ground
    { kind: 'platform', x: 50, y: 5.5, width: 4, height: 5, to: [50, 1.5], seconds: 3, rest: 2.5 },
  ],
  walkthrough: [
    { step: 0, tilt: 'right' }, // three berries, and onto the drum at the foot of the cliff
    { step: 575, tilt: 'left' },
    { step: 655, tilt: 'level' },
    { step: 665, bump: 60 }, // one bump, and every bounce is higher than the last
    { step: 1126, tilt: 'right' }, // high enough: lean over the cliff
    { step: 1186, tilt: 'level' },
    { step: 1206, tilt: 'right' },
    { step: 1226, tilt: 'left' },
    { step: 1346, tilt: 'level' },
    { step: 1366, tilt: 'left' },
    { step: 1374, tilt: 'right' },
    { step: 1717, bump: 60 }, // a bump at a roll: over the thorns, through the berry above them
    { step: 1778, tilt: 'right' }, // up against the hanging stone
    { step: 2026, split: true }, // split: singles roll under it, and the draught floats them over the pit
    { step: 3185, gather: 40 }, // they heap up against the pillar: gather
  ],
};
