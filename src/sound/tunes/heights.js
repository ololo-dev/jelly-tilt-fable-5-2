// Frosted Heights: a slow turning in three, bells in thin air under the moon.
// Pure data: see ../tunes.js for how it is read.

export default {
  name: 'Thin Blue Air',
  for: 'Frosted Heights',
  key: 'B minor',
  tempo: 126,
  beats: 3,
  bars: 16,
  voices: [
    {
      name: 'glass bells', layer: 'lead', sound: 'bell', steps: 2, level: 0.17,
      bars: [
        'f#5 - - - d5 -',
        'b4 - - - d5 -',
        'g5 - - - d5 -',
        'b4 - - - . .',
        'a5 - - - f#5 -',
        'd5 - - - f#5 -',
        'e5 - - - c#5 -',
        'c#5 - a#4 - f#4 -',
        'b4 - d5 - f#5 -',
        'b5 - - - f#5 -',
        'g5 - - - e5 -',
        'b4 - e5 - g5 -',
        'd5 - g5 - b5 -',
        'a5 - - - e5 -',
        'f#5 - d5 - b4 -',
        'c#5 - - - . .',
      ],
    },
    {
      name: 'cold chords', layer: 'pad', sound: 'soft', steps: 1, level: 0.085,
      bars: [
        'f#3+b3+d4 - -',
        'f#3+b3+d4 - -',
        'g3+b3+d4 - -',
        'g3+b3+d4 - -',
        'f#3+a3+d4 - -',
        'f#3+a3+d4 - -',
        'e3+a3+c#4 - -',
        'f#3+a#3+c#4 - -',
        'f#3+b3+d4 - -',
        'f#3+b3+d4 - -',
        'g3+b3+e4 - -',
        'g3+b3+e4 - -',
        'g3+b3+d4 - -',
        'e3+a3+c#4 - -',
        'f#3+b3+d4 - -',
        'f#3+a#3+c#4 - -',
      ],
    },
    {
      name: 'deep steps', layer: 'bass', sound: 'bass', steps: 1, level: 0.27,
      bars: [
        'b2 - -', 'b2 - f#2', 'g2 - -', 'g2 - d3', 'd3 - -', 'd3 - a2', 'a2 - -', 'f#2 - c#3',
        'b2 - -', 'b2 - f#2', 'e2 - -', 'e2 - b2', 'g2 - -', 'a2 - -', 'b2 - -', 'f#2 - a#2',
      ],
    },
    {
      name: 'frost ticks', layer: 'beat', sound: 'tick', steps: 1, level: 0.045,
      bars: [
        '. x x', '. x x', '. x x', '. x x', '. x x', '. x x', '. x x', '. x x',
        '. x x', '. x x', '. x x', '. x x', '. x x', '. x x', '. x x', 'x x x',
      ],
    },
    {
      name: 'snow drum', layer: 'beat', sound: 'thump', steps: 1, level: 0.18,
      bars: [
        'x . .', 'x . .', 'x . .', 'x . .', 'x . .', 'x . .', 'x . .', 'x . .',
        'x . .', 'x . .', 'x . .', 'x . .', 'x . .', 'x . .', 'x . .', 'x . x',
      ],
    },
    {
      name: 'far horn', layer: 'counter', sound: 'reed', steps: 1, level: 0.065,
      bars: [
        'd4 - -', 'f#4 - -', 'b4 - -', 'g4 - -', 'f#4 - -', 'a4 - -', 'c#5 - -', 'a#4 - -',
        'd4 - f#4', 'd5 - -', 'b4 - -', 'g4 - -', 'b4 - -', 'c#5 - -', 'd5 - -', 'a#4 - -',
      ],
    },
    {
      name: 'ice chimes', layer: 'sparkle', sound: 'kalimba', steps: 2, level: 0.08,
      bars: [
        '. . b6 . f#6 .', '. . d6 . f#6 .', '. . b6 . g6 .', '. . d6 . g6 .',
        '. . a6 . f#6 .', '. . d6 . f#6 .', '. . a6 . e6 .', '. . a#6 . f#6 .',
        '. . b6 . f#6 .', '. . d6 . f#6 .', '. . b6 . g6 .', '. . e6 . g6 .',
        '. . b6 . g6 .', '. . a6 . e6 .', '. . b6 . f#6 .', '. . a#6 . c#6 f#6',
      ],
    },
  ],
};
