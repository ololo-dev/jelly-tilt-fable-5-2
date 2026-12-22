// Level 10, "Drum and Draught": a shaft with a drum at its foot, a draught
// that lifts only the light, and a way out at the top that only singles fit.
// Bump on the drum, split in the air, and lean the singles out.

export const level10 = {
  id: 10,
  name: 'Drum and Draught',
  ground: [
    [
      [0, 24], // top of the left wall
      [0, 3],
      [14.5, 3],
      [14.5, 2.5], // the drum, in its bed at the foot of the cliff
      [20, 2.5],
      [20, 13.5], // the cliff, 10.5 m high
      [40, 13.5],
      [40, 24], // top of the right wall
    ],
  ],
  stones: [
    { x: 13.5, y: 5.6, width: 1, height: 14 }, // the near wall of the shaft: a grown blob rolls in under it
    { x: 14.5, y: 16.6, width: 9.5, height: 3 }, // its roof
    { x: 20, y: 14.8, width: 4, height: 1.8 }, // the way out at the top is a squeeze 1.3 m high
    { x: 31, y: 13.5, width: 1, height: 12, opensFor: 6 }, // the gate: gives way to a blob of six
  ],
  startX: 3,
  flagX: 36,
  par: 38, // seconds
  berries: [[6, 3.5], [8, 3.5], [10, 3.5], [22, 14], [27, 14]],
  things: [
    { kind: 'bouncer', x: 14.5, y: 2.5, width: 5.5, height: 0.5, bounce: 1.6 },
    { kind: 'wind', x: 14.5, y: 6.2, width: 5.5, height: 8, push: [0, 12] }, // from 3.2 m above the drum up to the way out
  ],
  walkthrough: [
    { step: 0, tilt: 'right' }, // three berries, and onto the drum: it only holds a blob that rolls on
    { step: 974, tilt: 'left' },
    { step: 1200, tilt: 'level' }, // too heavy for the draught, however it bounces: this needs singles
    { step: 1260, bump: 60 }, // a bump throws it up to the foot of the draught
    { step: 1414, split: true }, // split at the top: the singles are light enough to be carried
    { step: 2314, tilt: 'right' }, // lean them out through the squeeze at the top: two berries, and a heap at the gate
    { step: 3131, gather: 40 }, // gather them
  ],
};
