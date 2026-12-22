// Level 4, "The Flue": wind. A breath of it on the way in, a flue up the
// cliff that lifts only the light, and a pit that only the light float over.

export const level4 = {
  id: 4,
  name: 'The Flue',
  // Two lines of ground; between them, from x = 34 to 39, a pit with wind rising out of it.
  ground: [
    [
      [0, 20], // top of the left wall
      [0, 3],
      [23, 3], // foot of the cliff, 9 m high
      [23, 12],
      [34, 12], // the edge of the pit
    ],
    [
      [39, 12], // the far edge
      [50, 12],
      [50, 20], // top of the right wall
    ],
  ],
  startX: 3,
  flagX: 47,
  par: 20, // seconds
  berries: [[12, 3.5], [14, 3.5], [16, 3.5], [36.5, 12.9]],
  things: [
    { kind: 'wind', x: 6.5, y: 3, width: 2.5, height: 2.5, push: [0, 13] }, // a breath to float on
    { kind: 'wind', x: 19.8, y: 3, width: 3.2, height: 11, push: [0, 12] }, // the flue
    { kind: 'wind', x: 34, y: 2, width: 5, height: 13, push: [0, 13] }, // the wind over the pit
  ],
  walkthrough: [
    { step: 0, tilt: 'right' }, // over the breath, three berries, into the flue: too heavy to rise
    { step: 960, split: true }, // four singles go up, and float over the pit one by one
  ],
};
