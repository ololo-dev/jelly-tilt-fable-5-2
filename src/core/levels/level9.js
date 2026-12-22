// Level 9, "The Bare Raft": a raft with no rim, over a bed of thorns. Stay
// on it by leaning against its pull; then a ledge and one more patch.

export const level9 = {
  id: 9,
  name: 'The Bare Raft',
  ground: [
    [
      [0, 16], // top of the left wall
      [0, 3],
      [10, 3],
      [10, 2], // the bed of thorns, a metre deep and sixteen long
      [26, 2],
      [26, 3],
      [32, 3], // foot of the ledge, 1.6 m high
      [32, 4.6],
      [46, 4.6],
      [46, 16], // top of the right wall
    ],
  ],
  startX: 3,
  flagX: 43,
  par: 28, // seconds
  berries: [[6, 3.5], [14, 3.7], [18, 3.7], [22, 3.7], [38, 7]],
  things: [
    { kind: 'thorns', x: 10, y: 2, width: 16, height: 0.4 },
    // the raft: its deck is level with the ground; it starts at the far side and comes over
    { kind: 'platform', x: 22, y: 2, width: 4, height: 1, to: [10, 2], seconds: 6, rest: 2.5 },
    { kind: 'thorns', x: 37, y: 4.6, width: 2, height: 0.4 },
  ],
  walkthrough: [
    { step: 0, tilt: 'right' }, // a berry on the way to the edge
    { step: 254, tilt: 'level' }, // wait there while the raft comes over
    { step: 665, tilt: 'right' }, // onto the raft while it rests
    { step: 779, tilt: 'left' }, // lean against its pull and ride, eating on the way
    { step: 899, tilt: 'right' },
    { step: 939, tilt: 'level' },
    { step: 1099, tilt: 'right' },
    { step: 1139, tilt: 'level' },
    { step: 1179, tilt: 'right' },
    { step: 1219, tilt: 'level' },
    { step: 1259, tilt: 'right' },
    { step: 1299, tilt: 'level' },
    { step: 1339, tilt: 'right' },
    { step: 1379, tilt: 'level' },
    { step: 1419, tilt: 'right' },
    { step: 1459, tilt: 'level' },
    { step: 1499, tilt: 'right' },
    { step: 1539, tilt: 'level' },
    { step: 1579, tilt: 'right' },
    { step: 1619, tilt: 'left' },
    { step: 1659, tilt: 'level' },
    { step: 1702, tilt: 'right' }, // off on the far side
    { step: 2024, bump: 60 }, // a bump at a roll, up the ledge
    { step: 2085, tilt: 'right' },
    { step: 2252, bump: 60 }, // and one more over the thorns, through the last berry
    { step: 2313, tilt: 'right' }, // on to the flag
  ],
};
