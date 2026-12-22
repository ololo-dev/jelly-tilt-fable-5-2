// Level 5, Prickle Lane. It brings in thorns: a touch costs a blob one single and
// throws it back. The first patch stands in the open behind an arch with a berry
// under it, so the blob that meets it has one to spare. Then thorns to jump in a
// dip, and thorns hanging from a low roof that only singles pass under.

export default {
  name: 'Prickle Lane',
  par: 24,
  ground: [[
    [0, 10], [0, 2], [17, 2], [19, 1.2], [23, 1.2], [25, 2], [44, 2], [44, 3.2], [54, 3.2], [54, 10],
  ]],
  rocks: [
    [[5, 4.1], [8, 4.1], [8, 10], [5, 10]],
    [[29, 3.75], [37, 3.75], [37, 10], [29, 10]],
  ],
  start: 3,
  flag: 51,
  berries: [[6.5, 0.9], [15.2, 0.5], [26.5, 0.5], [39.5, 0.5], [41.5, 0.5]],
  things: [
    { kind: 'thorns', x: 12.5, width: 1 },
    { kind: 'thorns', x: 21, width: 2.4 },
    { kind: 'thorns', x: 33, width: 7, above: 1.3, height: 0.45, hang: true },
    { kind: 'thorns', x: 47.5, width: 1 },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 552, hold: 'both' },
    { step: 672, hold: 'right' },
    { step: 984, hold: 'both' },
    { step: 1104, hold: 'right' },
    { step: 1392, hold: 'none' },
    { step: 1752, hold: 'none', split: true },
    { step: 1776, hold: 'right' },
    { step: 2976, hold: 'right', gather: true },
    { step: 3264, hold: 'both' },
    { step: 3384, hold: 'right' },
    { step: 3672, hold: 'both' },
    { step: 3792, hold: 'right' },
  ],
};
