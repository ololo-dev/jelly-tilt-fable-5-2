// Morning Meadows: a bouncing, plucked tune for rolling downhill in the dew.
// Pure data: see ../tunes.js for how it is read.

export default {
  name: 'Dew Rolling',
  for: 'Morning Meadows',
  key: 'G major',
  tempo: 112,
  beats: 4,
  bars: 8,
  voices: [
    {
      name: 'plucked melody', layer: 'lead', sound: 'pluck', steps: 2, level: 0.22,
      bars: [
        'd5 . b4 d5 g5 - d5 .',
        'e5 . b4 e5 g5 - e5 .',
        'e5 d5 c5 e5 g5 - e5 c5',
        'd5 - a4 - f#4 a4 d5 .',
        'b4 d5 g5 b5 a5 - g5 .',
        'g5 e5 b4 e5 g5 - b4 .',
        'a4 c5 e5 a5 g5 e5 c5 a4',
        'd5 - f#5 a5 d5 - . .',
      ],
    },
    {
      name: 'soft chords', layer: 'pad', sound: 'soft', steps: 1, level: 0.08,
      bars: [
        'g3+b3+d4 - - -',
        'g3+b3+e4 - - -',
        'g3+c4+e4 - - -',
        'f#3+a3+d4 - - -',
        'g3+b3+d4 - - -',
        'g3+b3+e4 - - -',
        'a3+c4+e4 - - -',
        'f#3+a3+d4 - - -',
      ],
    },
    {
      name: 'hopping bass', layer: 'bass', sound: 'bass', steps: 2, level: 0.26,
      bars: [
        'g2 . d3 . g2 . d3 g2',
        'e2 . b2 . e2 . b2 e2',
        'c3 . g2 . c3 . g2 c3',
        'd3 . a2 . d3 . a2 d3',
        'g2 . d3 . g2 . d3 g2',
        'e2 . b2 . e2 . b2 e2',
        'a2 . e3 . a2 . e3 a2',
        'd3 . a2 . d3 . e3 f#3',
      ],
    },
    {
      name: 'grass ticks', layer: 'beat', sound: 'tick', steps: 2, level: 0.05,
      bars: [
        '. x . x . x . x',
        '. x . x . x . x',
        '. x . x . x . x',
        '. x . x . x x x',
        '. x . x . x . x',
        '. x . x . x . x',
        '. x . x . x . x',
        '. x . x . x x x',
      ],
    },
    {
      name: 'footfall', layer: 'beat', sound: 'thump', steps: 1, level: 0.2,
      bars: ['x . x .', 'x . x .', 'x . x .', 'x . x .', 'x . x .', 'x . x .', 'x . x .', 'x . x x'],
    },
    {
      name: 'reed below', layer: 'counter', sound: 'reed', steps: 1, level: 0.07,
      bars: [
        'b4 - d5 -',
        'g4 - b4 -',
        'e4 - g4 -',
        'f#4 - a4 -',
        'd5 - b4 -',
        'b4 - g4 -',
        'c5 - e5 -',
        'a4 - f#4 -',
      ],
    },
    {
      name: 'dewdrops', layer: 'sparkle', sound: 'bell', steps: 2, level: 0.065,
      bars: [
        'g6 . d6 . b5 . d6 .',
        'g6 . e6 . b5 . e6 .',
        'g6 . e6 . c6 . e6 .',
        'f#6 . d6 . a5 . d6 .',
        'g6 . d6 . b5 . d6 .',
        'g6 . e6 . b5 . e6 .',
        'a6 . e6 . c6 . e6 .',
        'f#6 . d6 . a5 d6 f#6 .',
      ],
    },
  ],
};
