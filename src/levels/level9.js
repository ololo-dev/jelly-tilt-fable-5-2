// Level 9, Bramble Loft. A valley full of thorns under a roof of thorns, and a
// draught between them: only singles float across, level and unhurried. They meet
// again in a basin on the far side, and leave it as one, into a headwind.

export default {
  name: 'Bramble Loft',
  par: 24,
  ground: [[[0, 14], [0, 5], [12, 5], [12, 1], [30, 1], [30, 5], [32, 5], [32, 4], [38, 4], [38, 5], [50, 5], [50, 14]]],
  rocks: [
    [[5, 7.1], [8, 7.1], [8, 14], [5, 14]],
    [[11, 9.6], [31, 9.6], [31, 14], [11, 14]],
  ],
  start: 3,
  flag: 48,
  berries: [[6.5, 0.9], [34, 0.5], [36.5, 0.5]],
  things: [
    { kind: 'thorns', x: 21, width: 17 },
    { kind: 'thorns', x: 21, width: 19, y: 9.15, height: 0.45, hang: true },
    { kind: 'wind', x: 21, y: 1, width: 18, height: 5.6, blow: [0, 15] },
    { kind: 'wind', x: 43, width: 6, height: 4, blow: [-10, 0] },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 720, hold: 'none', split: true },
    { step: 744, hold: 'right' },
    { step: 1344, hold: 'left' },
    { step: 1584, hold: 'none' },
    { step: 2064, hold: 'right', gather: true },
    { step: 2784, hold: 'both' },
    { step: 2904, hold: 'right' },
  ],
};
