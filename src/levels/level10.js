// Level 10, Counterweight. Two gates and no berry on the ground: weight is won in
// the air, on the way up from a puffball. The first plate lies on top of a mesa and
// asks for two, the second at the foot of its gate and asks for four.

export default {
  name: 'Counterweight',
  par: 23,
  ground: [[[0, 14], [0, 2], [14, 2], [14, 5.5], [22, 5.5], [22, 2], [50, 2], [50, 14]]],
  start: 3,
  flag: 47,
  berries: [[12.52, 3.49], [31.03, 4.03], [35.01, 4.98]],
  things: [
    { kind: 'puffball', x: 9.6, width: 2.4, lift: 4.6 },
    { kind: 'gate', x: 38, height: 6.5, plate: 18, needs: 2 },
    { kind: 'puffball', x: 27.3, width: 2.6, lift: 4 },
    { kind: 'gate', x: 44, height: 6.5, plate: 43, needs: 4 },
  ],
  walkthrough: [
    { step: 0, hold: 'right' },
    { step: 288, hold: 'none' },
    { step: 1008, hold: 'both' },
    { step: 1128, hold: 'right' },
    { step: 1512, hold: 'none' },
    { step: 1992, hold: 'right' },
  ],
};
