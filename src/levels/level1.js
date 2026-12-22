// Level 1: the twelve points A to L of the brief. A-B and K-L are the end walls,
// G-H is the ledge that takes a bump.

export default {
  name: 'Morning Meadow',
  par: 15,
  ground: [
    [
      [0, 8], [0, 2], [8, 2], [14, 0.5], [20, 0.5], [26, 2],
      [30, 2], [30, 3.2], [38, 3.2], [44, 1.7], [50, 1.7], [50, 8],
    ],
  ],
  start: 3,
  flag: 47,
  // Each berry: x, and how high above the ground it hangs.
  berries: [[11, 0.5], [17, 0.5], [23, 0.5], [34, 0.5], [41, 0.5]],
  // Roll right through the dip, charge on the run-up to the ledge, bump over it, roll on to the flag.
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 1645, hold: 'both' },
    { step: 1765, hold: 'right' },
  ],
};
