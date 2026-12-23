// The tune of the map: an easy walk that never arrives, because the last bar
// leans back into the first. Pure data: see ../tunes.js for how it is read.

export default {
  name: 'Where To, Dollop?',
  for: 'map',
  key: 'C major',
  tempo: 92,
  beats: 4,
  bars: 8,
  voices: [
    {
      name: 'thumb piano', layer: 'lead', sound: 'kalimba', steps: 2, level: 0.24,
      bars: [
        'e5 - g5 - e5 d5 c5 -',
        'a4 - c5 - e5 - c5 -',
        'a4 - c5 f5 e5 - c5 -',
        'd5 - b4 - g4 a4 b4 -',
        'g5 - e5 - b4 - e5 -',
        'c5 - e5 a5 g5 - e5 -',
        'f5 - d5 - a4 d5 f5 -',
        'g5 - f5 d5 b4 - d5 .',
      ],
    },
    {
      name: 'warm chords', layer: 'pad', sound: 'soft', steps: 1, level: 0.085,
      bars: [
        'c4+e4+g4 - - -',
        'a3+c4+e4 - - -',
        'a3+c4+f4 - - -',
        'g3+b3+d4 - - -',
        'g3+b3+e4 - - -',
        'a3+c4+e4 - - -',
        'a3+d4+f4 - - -',
        'g3+b3+d4 - - -',
      ],
    },
    {
      name: 'walking bass', layer: 'bass', sound: 'bass', steps: 1, level: 0.26,
      bars: [
        'c3 - g2 -',
        'a2 - e2 -',
        'f2 - c3 -',
        'g2 - d3 -',
        'e2 - b2 -',
        'a2 - e3 -',
        'd3 - a2 -',
        'g2 - b2 d3',
      ],
    },
    {
      name: 'second voice', layer: 'counter', sound: 'reed', steps: 1, level: 0.075,
      bars: [
        'g4 - e4 -',
        'e4 - a4 -',
        'c4 - f4 -',
        'b3 - d4 -',
        'b3 - g4 -',
        'e4 - c4 -',
        'd4 - f4 -',
        'd4 - b3 -',
      ],
    },
    {
      name: 'glints', layer: 'sparkle', sound: 'bell', steps: 2, level: 0.07,
      bars: [
        '. . c6 . . . g5 .',
        '. . a5 . . . e6 .',
        '. . f5 . . . c6 .',
        '. . g5 . . . d6 .',
        '. . e6 . . . b5 .',
        '. . a5 . . . c6 .',
        '. . d6 . . . a5 .',
        '. . g5 . b5 . d6 .',
      ],
    },
  ],
};
