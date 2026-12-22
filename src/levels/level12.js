// Level 12, Jam Summit. Everything the blob has met, on the way up: a headwind to
// lean into grown, a squeeze to pass as singles, a draught up the cliff, a gate that
// weighs them all, thorns to jump, a puffball over the chasm and a last ledge.

export default {
  name: 'Jam Summit',
  par: 38,
  ground: [
    [[0, 16], [0, 2], [30, 2], [30, 6.5], [56.4, 6.5]],
    [[63.4, 6.5], [72, 6.5], [72, 7.7], [79, 7.7], [79, 16]],
  ],
  rocks: [[[20, 3.3], [24, 3.3], [24, 16], [20, 16]]],
  start: 3,
  flag: 76,
  berries: [[6, 0.5], [8.5, 0.5], [22, 0.5], [34, 0.5], [55.6, 2.57]],
  things: [
    { kind: 'wind', x: 14, width: 6, height: 4, blow: [-8, 0] },
    { kind: 'wind', x: 28.5, width: 3, height: 7, blow: [0, 18] },
    { kind: 'gate', x: 38, height: 4, plate: 37, needs: 5 },
    { kind: 'thorns', x: 44, width: 1 },
    { kind: 'puffball', x: 54.4, width: 2.6, lift: 4.5 },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 1800, hold: 'right', split: true },
    { step: 1824, hold: 'right' },
    { step: 2784, hold: 'right', split: true },
    { step: 2808, hold: 'right' },
    { step: 3768, hold: 'right', gather: true },
    { step: 4248, hold: 'both' },
    { step: 4368, hold: 'right' },
    { step: 4704, hold: 'none' },
    { step: 5424, hold: 'both' },
    { step: 5544, hold: 'right' },
    { step: 6264, hold: 'both' },
    { step: 6384, hold: 'right' },
  ],
};
