// Level 6, The Weighbridge. It brings in the gate and its plate: the plate weighs
// the blobs that stand on it, and when they weigh enough the gate sinks for good.
// The first plate lies in the path and asks for one, so the gate opens by itself.
// The second asks for three: two berries, one of them out of reach without a bump.
// The third lies behind a squeeze and asks for four: singles must gather on it.

export default {
  name: 'The Weighbridge',
  par: 23,
  ground: [[[0, 10], [0, 2], [27, 2], [29, 1.4], [35, 1.4], [37, 2], [50, 2], [50, 10]]],
  rocks: [[[29, 2.7], [35, 2.7], [35, 10], [29, 10]]],
  start: 3,
  flag: 46,
  berries: [[14, 0.5], [17.5, 2.1], [32, 0.5]],
  things: [
    { kind: 'gate', x: 11, height: 3.5, plate: 7, needs: 1 },
    { kind: 'gate', x: 25, height: 3.5, plate: 21, needs: 3 },
    { kind: 'gate', x: 42, height: 3.5, plate: 41, needs: 4 },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 912, hold: 'both' },
    { step: 1032, hold: 'right' },
    { step: 2232, hold: 'right', split: true },
    { step: 2256, hold: 'right' },
    { step: 3216, hold: 'right', gather: true },
    { step: 3576, hold: 'right' },
  ],
};
