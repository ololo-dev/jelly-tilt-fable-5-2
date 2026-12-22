// Level 3, Puffball Hollow. It brings in the puffball: a cushion that throws a blob
// back up higher than it came. The first one lies under a small drop, so the blob
// falls on it by itself; the second is the only way up a cliff; the third is the
// only way out of the hollow.

export default {
  name: 'Puffball Hollow',
  par: 24,
  ground: [[
    [0, 10], [0, 3], [7, 3], [7, 2], [26, 2], [26, 5], [34, 5], [34, 1.6], [44, 1.6], [44, 5.2], [53, 5.2], [53, 12],
  ]],
  start: 3,
  flag: 49,
  berries: [[11.5, 2.3], [16, 0.5], [30, 0.5], [37, 0.5], [41, 3.6]],
  things: [
    { kind: 'puffball', x: 9.2, width: 2.4, lift: 3 },
    { kind: 'puffball', x: 22.8, width: 2.6, lift: 4.2 },
    { kind: 'puffball', x: 41, width: 3, lift: 5 },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 720, hold: 'none' },
    { step: 1320, hold: 'both' },
    { step: 1440, hold: 'right' },
    { step: 1920, hold: 'none' },
    { step: 2280, hold: 'right' },
    { step: 2424, hold: 'none' },
    { step: 3264, hold: 'both' },
    { step: 3384, hold: 'right' },
  ],
};
