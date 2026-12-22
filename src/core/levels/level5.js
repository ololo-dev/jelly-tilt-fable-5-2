// Level 5, "Bramble Step": thorns. One patch to meet with a berry to
// spare, then wider ones to jump, and a gate that counts who is left.

export const level5 = {
  id: 5,
  name: 'Bramble Step',
  ground: [
    [
      [0, 12], // top of the left wall
      [0, 3],
      [52, 3],
      [52, 12], // top of the right wall
    ],
  ],
  stones: [{ x: 44, y: 3, width: 1, height: 10, opensFor: 3 }], // the gate: gives way to a blob of three
  startX: 3,
  flagX: 49,
  par: 21, // seconds
  berries: [[6, 3.5], [14, 3.5], [16, 3.5], [18, 3.5], [31, 3.5]],
  things: [
    { kind: 'thorns', x: 10, y: 3, width: 1, height: 0.4 }, // the first: a berry's worth to learn it
    { kind: 'thorns', x: 22, y: 3, width: 2.5, height: 0.4 },
    { kind: 'thorns', x: 34, y: 3, width: 3, height: 0.4 }, // the widest: a running jump from its very edge
  ],
  walkthrough: [
    { step: 0, tilt: 'right' }, // a berry, then straight into the first patch: one single gone, thrown back
    { step: 382, tilt: 'level' },
    { step: 583, tilt: 'right' },
    { step: 716, bump: 60 }, // over it this time
    { step: 776, tilt: 'right' }, // three berries
    { step: 1130, bump: 60 }, // over the second patch, onto a berry
    { step: 1190, tilt: 'right' },
    { step: 1479, bump: 60 }, // over the widest, and lean on the gate
    { step: 1539, tilt: 'right' },
  ],
};
