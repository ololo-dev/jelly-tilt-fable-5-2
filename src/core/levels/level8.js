// Level 8, "Headwind Hall": a wind that blows the light ones back, a stone
// that stops the heavy ones. Big through the wind, small under the stone,
// big again through the second wind.

export const level8 = {
  id: 8,
  name: 'Headwind Hall',
  ground: [
    [
      [0, 16], // top of the left wall
      [0, 3],
      [26, 3], // the first wind, then the floor under the hanging stone
      [28, 2], // down into the lower hall
      [40, 2], // the second wind, then the foot of the step
      [40, 3.2], // the step, 1.2 m up
      [52, 3.2],
      [52, 16], // top of the right wall
    ],
  ],
  stones: [
    { x: 22.5, y: 4.3, width: 3.5, height: 12 }, // the hanging stone: the passage under it is 1.3 m high
    { x: 44, y: 3.2, width: 1, height: 12, opensFor: 6 }, // the gate: gives way to a blob of six
  ],
  startX: 3,
  flagX: 49,
  par: 40, // seconds
  berries: [[5, 3.5], [6.5, 3.5], [8, 3.5], [9.5, 3.5], [11, 3.5]],
  things: [
    { kind: 'wind', x: 14, y: 3, width: 4, height: 3.5, push: [-8, 0] }, // too strong for a single
    { kind: 'wind', x: 31, y: 2, width: 4, height: 3.5, push: [-10, 0] }, // stronger still, past the stone
  ],
  walkthrough: [
    { step: 0, tilt: 'right' }, // five berries make a blob heavy enough to lean through the wind
    { step: 1326, split: true }, // six singles roll under it and down into the lower hall
    { step: 2353, gather: 40 }, // the wind holds the singles in a row: gather them
    { step: 3272, bump: 60 }, // a bump at a roll, up the step
    { step: 3333, tilt: 'right' }, // lean on the gate, and on to the flag
  ],
};
