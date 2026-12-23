# The music of Dollop

Four tunes, composed for this game and written down as plain data in `src/sound/tunes/`. Nothing is
sampled and nothing is borrowed: every sound is made by the browser's Web Audio from oscillators and
hiss (`src/sound/instruments.js`, `synth.js`). `node bin/music.js` prints one line for each tune.

Nobody has heard any of this. It was written by a program that cannot listen; what was checked is
what can be measured (see the end of this page). The first thing to do with it is to listen.

## How to read the bars

`G4` a note begins · `–` it goes on · `·` silence · `x` a hit without a pitch · `C4+E4+G4` together ·
`|` a bar line. Every voice writes its bars in steps of equal length; how many to a beat is said with
the voice. The beat is the quarter note in all four tunes.

## The tunes

### Where To, Dollop?

| for | key | tempo | metre | loop | voices |
| --- | --- | --- | --- | --- | --- |
| the map | C major | 92 beats a minute | 4/4 | 8 bars, 20.9 s | 5 |

An easy walk. The chords go C, Am, F, G, Em, Am, Dm, G: the last bar leans back into the first, so
the loop never arrives and never has to start again.

- **thumb piano** (the melody, two steps a beat): `E5 – G5 – E5 D5 C5 – | A4 – C5 – E5 – C5 – | A4 – C5 F5 E5 – C5 – | D5 – B4 – G4 A4 B4 –`
- **warm chords** (one step a beat): `C4+E4+G4 – – – | A3+C4+E4 – – –`
- **walking bass**: `C3 – G2 – | A2 – E2 –`
- **second voice**: `G4 – E4 – | E4 – A4 –`
- **glints** (bells, two steps a beat): `· · C6 · · · G5 · | · · A5 · · · E6 ·`

What changes it: the journey. With only the first region open the map plays melody, chords and bass.
The second voice joins once a level of Amber Thicket is open (five levels open), the glints once a
level of Frosted Heights is (nine).

### Dew Rolling

| for | key | tempo | metre | loop | voices |
| --- | --- | --- | --- | --- | --- |
| Morning Meadows, levels 1 to 4 | G major | 112 beats a minute | 4/4 | 8 bars, 17.1 s | 7 |

Bouncing and plucked, for rolling downhill in the dew. Chords: G, Em, C, D, G, Em, Am, D.

- **plucked melody** (two steps a beat): `D5 · B4 D5 G5 – D5 · | E5 · B4 E5 G5 – E5 · | E5 D5 C5 E5 G5 – E5 C5 | D5 – A4 – F#4 A4 D5 ·`
- **soft chords**: `G3+B3+D4 – – – | G3+B3+E4 – – –`
- **hopping bass** (two steps a beat): `G2 · D3 · G2 · D3 G2 | E2 · B2 · E2 · B2 E2`
- **grass ticks** (hiss, on the off-beats): `· x · x · x · x`
- **footfall** (a soft drum): `x · x ·`
- **reed below** (the second voice): `B4 – D5 – | G4 – B4 –`
- **dewdrops** (bells, two steps a beat): `G6 · D6 · B5 · D6 · | G6 · E6 · B5 · E6 ·`

### Lantern Brambles

| for | key | tempo | metre | loop | voices |
| --- | --- | --- | --- | --- | --- |
| Amber Thicket, levels 5 to 8 | D minor | 88 beats a minute | 4/4, three steps to a beat | 8 bars, 21.8 s | 7 |

A slow shuffle, sneaking between the thorns at the end of the day. Chords: Dm, Dm, Gm, A, Dm, B♭,
Gm, A. The A is major: its C♯ is the one note outside the key, and it pulls the loop home.

- **reed melody** (three steps a beat): `D4 – – F4 – A4 D5 – – A4 – F4 | E4 – F4 D4 – – · · · A3 – D4 | G4 – – Bb4 – D5 G4 – – Bb4 – A4 | A4 – – C#5 – E5 A4 – – · · ·`
- **dusk chords**: `F3+A3+D4 – – – | F3+A3+D4 – – –`
- **creeping bass** (three steps a beat): `D2 – – · · A2 D3 – – A2 – – | D2 – – · · A2 D3 – – C3 – –`
- **dry leaves** (hiss, shuffled): `x · x x · x x · x x · x`
- **soft drum**: `x · · · | x · x ·`
- **low hum** (the second voice, a thumb piano): `A3 – D4 – | F4 – E4 –`
- **fireflies** (bells): `· · D6 · · A5 · · F5 · · A5`

### Thin Blue Air

| for | key | tempo | metre | loop | voices |
| --- | --- | --- | --- | --- | --- |
| Frosted Heights, levels 9 to 12 | B minor | 126 beats a minute | 3/4 | 16 bars, 22.9 s | 7 |

A slow turning in three, bells in thin air under the moon. The tempo is the fastest of the four, but
the melody moves in long notes, a bar at a time. Chords, two bars each at first: Bm, G, D, A to F♯,
then Bm, Em, G, A, Bm, F♯. The A♯ of the F♯ chord is the note outside the key.

- **glass bells** (the melody, two steps a beat): `F#5 – – – D5 – | B4 – – – D5 – | G5 – – – D5 – | B4 – – – · ·`
- **cold chords**: `F#3+B3+D4 – – | F#3+B3+D4 – –`
- **deep steps** (the bass): `B2 – – | B2 – F#2`
- **frost ticks** (hiss, on two and three): `· x x`
- **snow drum** (on one): `x · ·`
- **far horn** (the second voice): `D4 – – | F#4 – –`
- **ice chimes** (two steps a beat): `· · B6 · F#6 · | · · D6 · F#6 ·`

## What in the play changes a level's tune, and how

The three tunes of the regions answer the play in the same way (`src/sound/arrange.js`). The tune
itself never changes and is never started again; what changes is which of its voices play and how
the melody is played. A level begins with melody, chords and bass.

| in the play | in the tune |
| --- | --- |
| the blob grows: the first berry | the beat comes in (ticks and drum) |
| the blob grows: half the berries of the level | the second voice comes in |
| the last berry | the high voice joins (dewdrops, fireflies, ice chimes) |
| a split | the melody bursts into singles: every note short, each with an echo an octave up, half a step later and half as loud |
| a gather (one blob again) | the melody is whole again |
| a blob in the air (every blob off the ground for more than 0.12 s) | the bass lets go, and comes back when something lands |
| a blob lost | the whole tune is heard as through a wall (a low-pass filter closes to 480 Hz) for 2.4 s, then clears |
| a thorn takes a single | the blob has shrunk: voices that came with its size can leave again |
| the flag: the level is finished | the beat stops; melody, chords, bass, second voice and high voice play the level out |

Every one of these begins on a beat. The conductor (`src/sound/conductor.js`) hands the music to the
browser one beat at a time, a quarter of a second ahead; a change that is asked for is made at the
next beat that has not been handed out, never inside one. Voices are not switched on and off like
lamps: a voice that leaves simply gets no new notes and its last note rings out, a voice that joins
begins with its next note. So nothing clicks, nothing stops and the bar goes on.

From the map into a level, and from a level of one region into a level of another, the new tune
begins at its first bar exactly where the next beat of the old one would have been; the old tune
fades under it in 0.4 s, on a deck of its own. A level of the same region keeps the tune going.

## The sounds of the play

Every pitch is taken from the key of the tune that is playing (`src/sound/sfx.js`): from the five
notes of the key that never clash with any of its chords, or from the chord on its tonic. In
D minor a berry sounds D, F, G, A, C; in G major G, A, B, D, E.

| what happens | what is heard |
| --- | --- |
| rolling | one hiss that never stops, through a filter that rings on a note of the key: louder and a note higher for every 1.7 m/s, silent below 0.4 m/s |
| landing | a low drum on the fifth and a puff of dust: silent below 0.8 m/s, louder the harder, loudest from 7.8 m/s |
| bump | a low drum on the tonic and a puff, by the charge; half as much when nothing was thrown |
| berry | a bell and a drop: one step of the five-note scale higher for every berry eaten; the last berry runs on up |
| split | the chord falls apart in three drops, top down |
| gather | two notes run up into the tonic |
| blob lost | a sigh that slides down an octave |
| blob home | two bright notes of the chord |
| flag | the chord climbs to the tonic above |
| the three stars | each its own note as it lands on the card: the tonic, the third, the fifth |
| also | a puffball's throw (a spring), a thorn (a tick and a low note), a gate sinking (a drum and a settling fifth) |

The music and the sounds each have their own way to the loudspeaker (`src/sound/mixer.js`), so each
has its own switch and its own meter; one compressor at the end leans on the loudest moments.

## Switches and pause

- **Music** and **Sounds** are two switches in the options (the sun button), beside Less motion.
  Both are kept on the device. With the music off the beats are still counted in silence: switched
  on again, the tune is where it would have been.
- Nothing is heard before the first touch or key: the browser's audio is not even made before it.
  Until then a line on the page says "Sound wakes at your first touch or key", and the note on the
  options button shows that there is sound and whether it is on.
- **Pause** is `K` (or the key called Pause) and the first button of the top row; P belongs to demo
  mode. The world, the level's clock and the music stop: the audio's own clock is suspended, so the
  notes already handed out wait with it and everything goes on from the same moment. A hidden page
  waits in the same way and goes on by itself when it is seen again.

## What was checked, and what could not be

Checked by unit tests (`test/tunes.test.js`, `conductor.test.js`, `arrange.test.js`, `sfx.test.js`,
`player.test.js`, `audio.test.js`, `pause.test.js`, `loop.test.js`): every voice is whole bars, no
note is held past the end of the loop, a change waits for the next beat, the sounds are in key, a
harder landing is louder, the switches are kept, a pause loses no step and no beat.

Checked in Chrome, headless, with its real audio (`tools/checks/sound.js`): no audio before the first
key or touch; the map's tune, then the region's from a beat on; in the demos of levels 1 and 2, and
at the pit of level 2, the tune comes to every arrangement named above and every sound is heard;
no beat was ever handed out late; music and sounds are each silent on their own meter when switched
off; pause and a hidden page stop the world's steps and the audio's clock together. Every tune was
also rendered whole, three rounds with all voices: the loudest sample is 0.72 of full scale, no beat
is silent, the step from sample to sample at the seam of the loop is no bigger than elsewhere.

Not checked, because it cannot be measured: whether the tunes are pleasant, whether the melodies
suit their regions, whether the balance of music and sounds is right to an ear, and how it sounds
on a phone's small speaker.

## Stills

- `01-sound-controls-wide-screen.png`: the options with Music and Sounds, the pause button, 1280 x 720
- `02-sound-controls-narrow-screen.png`: the same at 375 x 812 by touch, the music switched off
- `03-the-game-paused.png`: the game paused in Frosted Heights
- `04-before-the-first-touch-sound-waits.png`: the map before the first touch
