// Level 8, Gusty Hollow. Wind both ways: a headwind that only a grown blob can lean
// into, then a draught up a cliff that only singles can ride, then a squeeze and a
// harder headwind before the flag. Heavy to push through, light to fly.

export default {
  name: 'Gusty Hollow',
  par: 30,
  ground: [[[0, 12], [0, 2], [30, 2], [30, 7], [53, 7], [53, 13]]],
  rocks: [[[36, 8.3], [40, 8.3], [40, 13], [36, 13]]],
  start: 3,
  flag: 51,
  berries: [[6, 0.5], [9, 0.5], [34, 0.5]],
  things: [
    { kind: 'wind', x: 17, width: 8, height: 4, blow: [-8, 0] },
    { kind: 'wind', x: 28.5, width: 3, height: 7, blow: [0, 18] },
    { kind: 'wind', x: 45.5, width: 6, height: 4, blow: [-12, 0] },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 2400, hold: 'right', split: true },
    { step: 2424, hold: 'right' },
    { step: 3744, hold: 'right', gather: true },
    { step: 4464, hold: 'right' },
  ],
};
