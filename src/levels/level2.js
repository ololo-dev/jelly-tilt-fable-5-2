// Level 2: a burrow under the brambles.
// One long tunnel with a low middle: two berries under its first arch, the squeeze
// only singles pass, three more berries under the far arch. Then a basin to gather in,
// a wall that takes a bump, a pit that drops out of the level, and the flag.

export default {
  name: 'Bramble Burrow',
  par: 28,
  ground: [
    // From the left wall to the pit: the tunnel floor, the basin, the wall, the bank.
    [
      [0, 9], [0, 2], [27, 2], [30, 1], [36, 1], [36, 2.8], [43, 2.8],
    ],
    // From the pit to the right wall: down to the flag.
    [
      [47.4, 2.2], [48.5, 2.2], [52, 1.5], [59, 1.5], [59, 9],
    ],
  ],
  rocks: [
    // The roof of the tunnel: 2.1 m of room under the arches, 1.3 m in the squeeze between them.
    [[8, 4.1], [15, 4.1], [15, 3.3], [20, 3.3], [20, 4.1], [26, 4.1], [26, 9], [8, 9]],
  ],
  start: 3,
  flag: 56,
  // Each berry: x, and how high above the ground it hangs. Under the arches none can be jumped over.
  berries: [[10.5, 0.9], [13, 0.9], [21.5, 0.9], [23.3, 0.9], [25.1, 0.9]],
  walkthrough: [
    // Roll under the first arch: two berries, and the blob is too big for the squeeze.
    { step: 0, hold: 'right' },
    // Burst into three singles; they roll through, eat under the far arch and pool in the basin.
    { step: 1200, hold: 'right', split: true },
    { step: 1210, hold: 'right' },
    // Gather them against the wall.
    { step: 3000, hold: 'right', gather: true },
    { step: 3100, hold: 'right' },
    // Bump up the wall onto the bank.
    { step: 3400, hold: 'both' },
    { step: 3520, hold: 'right' },
    // Charge on the run and jump the pit; roll down to the flag.
    { step: 4220, hold: 'both' },
    { step: 4340, hold: 'right' },
  ],
};
