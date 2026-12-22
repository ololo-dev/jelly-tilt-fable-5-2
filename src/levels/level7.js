// Level 7, Thistle Springs. Thorn beds too wide to jump, and puffballs to clear them
// with: one bed, then two beds with a puffball on the island between them.

export default {
  name: 'Thistle Springs',
  par: 24,
  ground: [[[0, 10], [0, 2], [70, 2], [70, 10]]],
  start: 3,
  flag: 67,
  berries: [[13.82, 3.77], [22.91, 0.43], [33.3, 4.11], [48.74, 5.26], [58.04, 4.01]],
  things: [
    { kind: 'puffball', x: 9, width: 2.4, lift: 4.5 },
    { kind: 'thorns', x: 13.75, width: 4.5 },
    { kind: 'puffball', x: 27.2, width: 2.4, lift: 4.5 },
    { kind: 'thorns', x: 34, width: 8.5 },
    { kind: 'puffball', x: 40.3, width: 3, lift: 4.5 },
    { kind: 'thorns', x: 46.5, width: 9 },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 288, hold: 'none' },
    { step: 1008, hold: 'both' },
    { step: 1128, hold: 'right' },
    { step: 1668, hold: 'none' },
    { step: 2388, hold: 'both' },
    { step: 2508, hold: 'right' },
    { step: 3516, hold: 'none' },
  ],
};
