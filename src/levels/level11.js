// Level 11, Switchback. The way goes up, and back on itself: right along the floor,
// up from a puffball and left along a shelf, up a draught as singles and right again
// along the bridge to a gate that wants them all together.

export default {
  name: 'Switchback',
  par: 40,
  ground: [[[0, 22], [0, 2], [27, 2], [27, 11.6], [40, 11.6], [40, 22]]],
  rocks: [
    [[6, 6], [20.5, 6], [20.5, 6.6], [6, 6.6]],
    [[6, 11], [27, 11], [27, 11.6], [6, 11.6]],
  ],
  start: 3,
  flag: 37,
  berries: [[8, 0.5], [11, 0.5], [12, 5.1]],
  things: [
    { kind: 'thorns', x: 15, width: 1 },
    { kind: 'puffball', x: 23.2, width: 2.4, lift: 5.8 },
    { kind: 'wind', x: 3, y: 5, width: 6, height: 8.4, blow: [0, 18] },
    { kind: 'gate', x: 33, height: 4, plate: 32, needs: 4 },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 720, hold: 'both' },
    { step: 840, hold: 'right' },
    { step: 1032, hold: 'none' },
    { step: 1992, hold: 'both' },
    { step: 2112, hold: 'right' },
    { step: 2352, hold: 'left' },
    { step: 3552, hold: 'left', split: true },
    { step: 3576, hold: 'left' },
    { step: 4416, hold: 'right' },
    { step: 6096, hold: 'right', gather: true },
    { step: 6576, hold: 'right' },
  ],
};
