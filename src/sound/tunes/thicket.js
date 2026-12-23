// Amber Thicket: a slow shuffle in three-to-a-beat, sneaking between the thorns
// at the end of the day. Pure data: see ../tunes.js for how it is read.

export default {
  name: 'Lantern Brambles',
  for: 'Amber Thicket',
  key: 'D minor',
  tempo: 88,
  beats: 4,
  bars: 8,
  voices: [
    {
      name: 'reed melody', layer: 'lead', sound: 'reed', steps: 3, level: 0.13,
      bars: [
        'd4 - - f4 - a4 d5 - - a4 - f4',
        'e4 - f4 d4 - - . . . a3 - d4',
        'g4 - - bb4 - d5 g4 - - bb4 - a4',
        'a4 - - c#5 - e5 a4 - - . . .',
        'd5 - - a4 - f4 d5 - e5 f5 - -',
        'f5 - - d5 - bb4 d5 - - f4 - -',
        'g4 - bb4 d5 - - bb4 - g4 e4 - -',
        'e4 - - a4 - c#5 e5 - - c#5 - a4',
      ],
    },
    {
      name: 'dusk chords', layer: 'pad', sound: 'soft', steps: 1, level: 0.085,
      bars: [
        'f3+a3+d4 - - -',
        'f3+a3+d4 - - -',
        'g3+bb3+d4 - - -',
        'e3+a3+c#4 - - -',
        'f3+a3+d4 - - -',
        'f3+bb3+d4 - - -',
        'g3+bb3+d4 - - -',
        'e3+a3+c#4 - - -',
      ],
    },
    {
      name: 'creeping bass', layer: 'bass', sound: 'bass', steps: 3, level: 0.27,
      bars: [
        'd2 - - . . a2 d3 - - a2 - -',
        'd2 - - . . a2 d3 - - c3 - -',
        'g2 - - . . d3 g2 - - d3 - -',
        'a2 - - . . e3 a2 - - e2 - -',
        'd2 - - . . a2 d3 - - a2 - -',
        'bb2 - - . . f3 bb2 - - f2 - -',
        'g2 - - . . d3 g2 - - bb2 - -',
        'a2 - - . . e3 a2 - - c#3 - -',
      ],
    },
    {
      name: 'dry leaves', layer: 'beat', sound: 'tick', steps: 3, level: 0.045,
      bars: [
        'x . x x . x x . x x . x',
        'x . x x . x x . x x . x',
        'x . x x . x x . x x . x',
        'x . x x . x x . x x x x',
        'x . x x . x x . x x . x',
        'x . x x . x x . x x . x',
        'x . x x . x x . x x . x',
        'x . x x . x x . x x x x',
      ],
    },
    {
      name: 'soft drum', layer: 'beat', sound: 'thump', steps: 1, level: 0.19,
      bars: ['x . . .', 'x . x .', 'x . . .', 'x . x .', 'x . . .', 'x . x .', 'x . . .', 'x . x x'],
    },
    {
      name: 'low hum', layer: 'counter', sound: 'kalimba', steps: 1, level: 0.13,
      bars: [
        'a3 - d4 -',
        'f4 - e4 -',
        'd4 - bb3 -',
        'c#4 - e4 -',
        'f4 - a4 -',
        'bb3 - d4 -',
        'bb3 - g3 -',
        'a3 - c#4 -',
      ],
    },
    {
      name: 'fireflies', layer: 'sparkle', sound: 'bell', steps: 3, level: 0.06,
      bars: [
        '. . d6 . . a5 . . f5 . . a5',
        '. . d6 . . a5 . . f5 . . a5',
        '. . d6 . . bb5 . . g5 . . bb5',
        '. . e6 . . c#6 . . a5 . . c#6',
        '. . d6 . . a5 . . f5 . . a5',
        '. . f6 . . d6 . . bb5 . . d6',
        '. . d6 . . bb5 . . g5 . . bb5',
        '. . e6 . . c#6 . . a5 . e6 .',
      ],
    },
  ],
};
