// Level 4, Whistling Gap. It brings in the wind: a stretch of air that blows one way
// and carries a blob by how wide it is for its weight. The first draught stands over
// plain ground with a berry in it: a single floats up, eats, and is too heavy to
// stay. The second is the only way up a cliff, the third the only way over the gap.

export default {
  name: 'Whistling Gap',
  par: 22,
  ground: [
    [[0, 12], [0, 2], [19, 2], [19, 6.5], [27, 6.5]],
    [[36, 6.5], [46, 6.5], [46, 14]],
  ],
  start: 3,
  flag: 42,
  berries: [[9.5, 3.4], [23, 0.5], [38.5, 0.5]],
  things: [
    { kind: 'wind', x: 9.5, width: 3, height: 4.5, blow: [0, 18] },
    { kind: 'wind', x: 17, width: 3, height: 6, blow: [0, 18] },
    { kind: 'wind', x: 31.5, y: 3.5, width: 8, height: 4.5, blow: [0, 18] },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 432, hold: 'none' },
    { step: 1032, hold: 'right' },
    { step: 1368, hold: 'none' },
    { step: 1608, hold: 'none', split: true },
    { step: 1632, hold: 'none' },
    { step: 2112, hold: 'right' },
    { step: 2472, hold: 'none' },
    { step: 2592, hold: 'none', split: true },
    { step: 2616, hold: 'none' },
    { step: 2688, hold: 'right' },
  ],
};
