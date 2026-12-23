# Dollop

A browser game where the player never touches the hero. Dollop, a soft spoonful
of raspberry jam, rests in a level of hills seen from the side. The player tilts
the whole world to make it roll and bumps the world to make it jump. Berries
make it grow; it bursts into singles to pass a squeeze and gathers again on the
other side. On the way it meets puffballs that throw it, wind that carries the
light, thorns that cost a single and gates that open under weight. Twelve levels
stand on a drawn map; each gives up to three stars, and what was earned is kept.
The levels lie in three regions, each with its own light, ground, plants and
creatures, which feel the tilt and the bump and answer to the blob. The map and
each region have a tune of their own, made in the browser, that follows the
play; the world can be heard, and paused.
Finished runs go to a leaderboard shared by everyone on the same server, which
plays every run itself before it enters it.

## Commands

run: `npm start`
test: `npm test`
coverage: `npm run coverage`
play: `node bin/play.js`
music: node bin/music.js

- `npm start` serves the game at <http://localhost:8137> (set `PORT` to move it)
  and keeps the leaderboard in `data/board.json` (set `BOARD_FILE` to move it).
- `npm test` runs the unit tests with Node's own test runner: no browser needed.
- `npm run coverage` runs the same tests under c8 and writes `coverage/`.
- `node bin/play.js` plays every level's walkthrough with no browser and prints
  one line of JSON for each:
  `{"level":4,"name":"Whistling Gap","finished":true,"time":…,"bumps":…,"berries":…,"of":…,"arrived":…,"things":["wind"],"stars":3}`.
- `node bin/music.js` reads the tunes with no browser and no sound and prints
  one line of JSON for each, the same on every run:
  `{"tune":"Dew Rolling","for":"Morning Meadows","tempo":112,"key":"G major","bars":8,"voices":7,"notes":210}`
  (`for` is the name of a region, or `map`; `voices` and `notes` are counts).
- `npm run test:browser` checks the scenarios that need a real page (layout on
  narrow screens, real keys and touches, the page's clock, the living world,
  the browser's real audio and the pause) in the installed Chrome, headless.
- `npm run capture` records the screencasts and stills of `docs/` (`node tools/capture.js split`
  records one folder). A screencast is a series of pictures of the page joined
  into a webm by `/opt/homebrew/bin/ffmpeg` (set `FFMPEG` to use another).
- `node tools/shot.js <dir> [--size 375x667] [--touch] [--video x.webm] step…`
  takes any picture or recording of the running game (steps: see `tools/browser.js`).
- `npm run lint` checks the code with ESLint.

Install once with `npm install`. Playwright is pinned to 1.65.2 and drives the
Google Chrome that is installed on this machine (`chromium.launch({ channel: 'chrome' })`
in `tools/browser.js`); do not download browsers. Playwright's own ffmpeg is not
here either, so nothing uses its `recordVideo`.

## Stack

- Plain JavaScript ES modules, no build step. The browser and Node load the very
  same files, so the rules the page plays by are the rules the tests and the
  `play:` command run.
- Canvas 2D for the world, HTML and CSS for the readouts and the touch controls.
- Web Audio for the music and the sounds: oscillators and hiss, no samples.
- No physics library: the soft body is about a hundred lines of our own.
- Dev tools only: `c8` (coverage), `eslint`, `playwright` (browser tests, captures).

## Layout

```
index.html, styles.css   the page: one canvas, readouts, touch controls
src/main.js              where the page begins: starts the game on the window (the page's only script)
src/levels/              the levels, one file each: pure data
  level1.js                Morning Meadow: the twelve points of the brief
  level2.js                Bramble Burrow: arch, squeeze, basin, wall, pit
  level3.js                Puffball Hollow: brings in the puffball
  level4.js                Whistling Gap: brings in the wind
  level5.js                Prickle Lane: brings in thorns
  level6.js                The Weighbridge: brings in the gate and its plate
  level7.js                Thistle Springs: puffballs over beds of thorns
  level8.js                Gusty Hollow: headwinds only the heavy pass, a draught only the light ride
  level9.js                Bramble Loft: singles float on a draught between thorns below and above
  level10.js               Counterweight: a puffball throws the blob onto a plate that opens a far gate
  level11.js               Switchback: three storeys, climbed by puffball, bump and draught
  level12.js               Jam Summit: the last one, with most of it
src/rules/               the rules of the world. No DOM, no canvas, no clock.
  constants.js             the numbers of the briefs (gravity, tilt, bump, step)
  terrain.js               strips of ground and rocks: solid test, contacts
  softbody.js              one blob: ring of points, springs, pressure, size
  crowd.js                 blobs together: pushing apart, burst, join
  things.js                the kinds of thing a level can hold; lets them act
  things/puffball.js         a cushion that throws a blob back higher than it fell
  things/wind.js             air that pushes every blob with the same force
  things/thorns.js           a touch costs a blob one single and throws it back
  things/gate.js             a plate that weighs blobs, a gate that sinks for good
  world.js                 one fixed step: tilt, things, bump, split, gather,
                           berries, lost and home, each in its order
  hands.js                 what the player's hands do in a step: swing the tilt, charge the bump, throw
  fates.js                 what becomes of blobs in a step: berries eaten, lost below, home at the flag
  levels.js                turns a level file into a level; the list of levels
  walkthrough.js           what a recording holds at each step
  play.js                  plays a recording (a walkthrough, a player's run) to the end
  stars.js                 the three stars of a run; which of two runs is better
  progress.js              the best run of every level; which levels are open
src/board/               the leaderboard's own rules. No DOM, no clock, no files.
  names.js                 what a name is (1 to 12 characters); the name of the house
  tables.js                best run per name and level; ranking; the table of the world
  judge.js                 reads a run that was sent, plays its recording, says what it gives
  board.js                 the tables with the judge in front and the house runs seated
src/server/              what only the server does
  api.js                   /api/board, /api/run, /api/runs over HTTP
  keep.js                  the tables in a file, written whole or not at all
src/sound/               the music and the sounds. Reads world state, never changes it.
  tunes/map.js, meadow.js, thicket.js, heights.js
                           the four tunes: pure data, bars written as text
  tunes.js                 reads a tune's data (whole bars, notes inside the loop); the list of tunes
  notes.js                 note names, pitches, keys: the arithmetic
  arrange.js               what the play asks of the music: which voices, how the melody is played
  conductor.js             counts the beats; a change asked for begins at the next beat. No audio, no clock
  beat.js                  what sounds in one beat: the notes whole, or burst into singles with an echo
  instruments.js           how each sound is made: plain numbers
  synth.js                 one note on a Web Audio context: oscillators or hiss under an envelope
  mixer.js                 the ways out: music (two decks, a muffle), sounds, one compressor, a meter each
  sfx.js                   the sounds of the play as notes in the key of the tune; the rolling
  roll.js                  the rolling on the audio context: one hiss through a filter that follows the speed
  player.js                hands the conductor's beats to the synth ahead of time; makes sounds at once
src/view/                the drawing. Reads world state, never changes it.
  palette.js               colour roles (one light, value groups, one loud colour)
  regions.js               the three regions: name, levels, tones of sky, ground, plants, creatures
  ink.js                   the hand in the line: seeded noise, brush strokes
  camera.js                world-to-screen transform that leans with the tilt
                           and backs off to keep every blob in view
  scenery.js               the look of a level laid out once from its terrain: outlines, grass runs, walls, hollows, pits
  backdrop.js              the sky with its sun or moon, clouds, far hills with trees
  ground.js                the ground drawn: soil, strata, hollows, roots, walls, the band of grass, the ink line
  flagArt.js               the flag: pole and waving cloth
  plantBeds.js             where plants grow: sown by a seeded rule, away from things, plates, flag and low berries
  plants.js                stems on springs that hang, bend under a blob and shake
  plantArt.js              the plants drawn: grass, the flower and the tall plant of each region
  creatureHomes.js         where creatures live: settled by a seeded rule, with air above them
  creatures.js             tuck, flit, gawp, dawdle: what each does when a blob comes by, at a tilt, at a bump
  creatureArt.js           the creatures drawn, in the pose of their habit
  berryArt.js              the berries
  thingArt.js              the things: cap, moving air, bramble, slab with pips
  actor.js                 a blob's acting: poses of the face, eased, blinks, gaze
  blobArt.js               a blob drawn over its ring; arrows to blobs out of view
  effects.js               dust, ticks, bits, numbers: answers to world events
  view.js                  what the picture keeps of a level between frames: camera, scenery, life, faces
  answers.js               the picture's answer to each kind of world event
  leaving.js               blobs that came home, drawn in to the flag
  pullArt.js               less motion: the dial and the arrows that show where gravity pulls
  renderer.js              one frame, back to front; moves the view on; what lives in view, as numbers
  mapArt.js                the map as a picture: ridges, path, landmarks, laid out for a screen
  mapLand.js               the regions as land on the map: which stretch of a row is whose, ground, crest, haze
  mapSky.js                the sky of the map and the sun or moon of each region
  mapSigns.js              a signpost with its name for each region
  mapFigures.js            the plants and creatures of each region as small figures
  mapLife.js               where those figures stand on the map: never behind a level, a light or a signpost
src/app/                 the browser glue
  clock.js                 fixed steps owed by the wall clock
  input.js                 keys and touch into one {left, right, split, gather}
  session.js               which level is open, its world, who holds it; records the run
  store.js                 keeps progress, the player's name and the switches of the options in the browser
  boardClient.js           asks the server for tables, sends runs; null when out of reach
  nameAsk.js               the question for a name: once, 1 to 12 characters
  sender.js                sends a finished run; the line on the card about its place
  boardScreen.js           the tables on the page: a level's, the world's, watch a run
  mapScreen.js             the map on the page: a button for every level in the picture
  readout.js               what the readouts say, as plain values: time, berries, bumps, little map, hint, card
  hud.js                   writes the readouts to the page, only when something shown has changed
  elements.js              the ids of the page's elements, by the role they play
  stage.js                 the picture of the open level sized to its canvas; the less-motion choice
  screens.js               what is on the page: the map, or the level that is open
  tables.js                the leaderboard on the page: tables, name, sending of runs
  audio.js                 the sound on the page: woken by the first touch or key, follows the play, two kept switches
  pause.js                 the pause: by hand (key, button) or because the page is hidden
  commands.js              what keys and buttons can ask for; which button asks for what
  loop.js                  one picture after another: steps owed, drawing, sound; waits while paused
  snapshot.js              the running game as plain values, for checks and captures
  game.js                  startGame(window): makes the parts and wires them to the page
bin/play.js              the `play:` command
bin/music.js             the `music:` command
tools/serve.js           the server for `run:`: the game's files and the leaderboard
tools/browser.js         headless Chrome on the real game: films (pictures joined by ffmpeg), snapshots
tools/shot.js            any picture or recording, from the command line
tools/capture.js         the screencasts and stills of docs/
tools/browser-check.js   scenario checks against the real page: all of them, or those named (`… pause map`)
tools/checks/            the scenarios, by subject: screens.js (the screens they open), layout.js (everything fits),
                         controls.js (keys, touch, clock), journey.js (map, stars, progress), board.js (tables),
                         plants.js, creatures.js, living.js (less motion, nothing hidden), sound.js (silence before
                         the first touch, the tune follows the play, rolling, a lost blob), switches.js, pause.js,
                         rendered.js (every tune rendered in the page: even beats, no clipping, no seam)
test/                    unit tests (node:test), one file per module (level1, level2 and music test what
                         those levels ask for and the `music:` command)
test/helpers/            driving a world; stand-ins for canvas, page, audio and server; a whole game on a
                         stand-in page; a view that watches a world; shared set-ups of the tests
docs/demo/, docs/split/, docs/things/, docs/world/, docs/board/, docs/living/   recordings of the game, with stills
docs/music/              notes.md: every tune, what changes it, the sounds; stills of the sound controls and the pause
```

## A level file

A level is one file in `src/levels/` and one line in the list of
`src/rules/levels.js`; nothing else knows about it. Points are `[x, y]` in metres.

```js
export default {
  name: 'Bramble Burrow',
  par: 28,                                           // seconds: a run within it earns the third star
  ground: [[[0, 9], [0, 2], …], [[47.4, 2.2], …]],  // strips, left to right; a gap is a pit
  rocks: [[[8, 4.1], [15, 4.1], …]],                // closed outlines: roofs, overhangs
  start: 3,                                          // the blob rests on the ground here
  flag: 56,                                          // the flag stands on the ground here
  berries: [[10.5, 0.9], …],                         // x, height above the ground
  things: [{ kind: 'puffball', x: 9.2, lift: 3 }, …], // kind, place, its own numbers (optional)
  walkthrough: [{ step: 0, hold: 'right' }, { step: 1200, hold: 'right', split: true }, …],
};
```

## Rules of the world, in short

- Lengths in metres, x right, y up. Fixed step: 1/240 s. Everything in
  `src/rules` advances only through `stepWorld(world, input)`; time is a count
  of steps, never a clock reading, so a run is the same on every machine.
- Tilt runs from −30° to +30° at 60°/s toward the held side, back to level when
  released. Gravity is 10 m/s² and leans with the tilt in the level's frame.
- Both sides held together charge the bump (full after 0.5 s); letting go
  throws a grounded blob up along the level's own "up" at 7 m/s × charge.
- The blob is a ring of 24 point masses joined by skin springs and inflated by
  the pressure of its body, around a heavy core on soft spokes. The ground
  pushes on each ring point; that alone is what flattens the blob.
- Air drag and a steady rolling resistance bring a blob left alone to rest.
- The clock starts with the first touch of the world and stops when the level
  is finished.
- A blob that touches a berry eats it and is one bigger. A blob of size n has n
  times the body of a single (√n m across) and is a scaled copy of one.
- Split (one press) bursts every blob into singles; they are born small inside
  it, fill out and push one another apart. While gather is held, blobs that
  touch join and their sizes add up.
- A blob 10 m below the lowest ground is lost; when none is left and none came
  home the level starts over. A blob within 1 m of the flag pole is home: it is
  counted by its size and leaves. The level is finished when no blob is left.

## The world, in short

- A run earns up to three stars: one for finishing, one for eating every berry,
  one for finishing within the level's `par`. Every walkthrough earns all three.
- Level 1 is open from the start; a level opens when the one before it is
  finished. The best run of a level (more stars, then the shorter time) is kept
  in the browser's local storage; `Forget` on the map clears it, after asking.
- The game opens on the map: the levels stand along a path that climbs ridges
  of hills, folded into more rows on a narrow screen. A closed level is grey,
  locked and does not answer; the path is worn as far as the player has come.
- Demo mode plays the walkthrough of the open level and opens the next one, but
  earns no stars: those are for runs played by hand from the first step.
- What the player holds is recorded as a walkthrough-shaped list; `playRecording`
  plays any such list under the rules and returns the same result as the page.

## The living world, in short

Nothing here is a rule: the regions, plants and creatures live in `src/view`, are
grown from the level by a seeded rule (the same on every visit) and never touch
a blob. `node bin/play.js` knows nothing of them.

- Three regions, four levels each, in order: Morning Meadows (1-4: morning sun,
  daisies and reeds; tuck, gawp, dawdle), Amber Thicket (5-8: low amber sun,
  bellflowers and ferns; flit, gawp, dawdle) and Frosted Heights (9-12: a pale
  moon, frost stars and sprigs; tuck, flit, gawp). The blob, the berries, the
  things and the flag keep their colours in every region; what only lives there
  is drawn in quiet middle tones and before the things, so it is never taken
  for something that acts and never hides one.
- Plants are stems on springs: they hang to the low side of a tilted world, bend
  away under a blob that rolls through them and shake when the world is bumped
  or a blob lands. Near a low berry only grass grows.
- Creatures: `tuck` ducks into the ground when a blob comes near, `flit` takes
  off and keeps away (never into rock), `gawp` watches the nearest blob and
  shuffles after it, `dawdle` crawls on whatever rolls by. All of them slide and
  cling when the world tilts and hop, duck or take off at a bump.
- The map shows the regions as three pieces of country along the path, each
  with its ground, its sun or moon, its plants and creatures and a signpost
  with its name.
- `Less motion` (the options panel, or the device's own preference at the first
  visit) keeps plants and creatures still, shakes nothing and draws the level
  upright: the world still tilts under the rules, and an arrow at the top and
  one on each blob show where gravity pulls. The choice is kept on the device.
- `window.dollop.snapshot().living` tells what the plants and creatures in view
  are doing; the browser checks read it.

## Music, sounds and pause, in short

- Four tunes, each with its own melody, key and tempo: `Where To, Dollop?` (the
  map, C major, 92), `Dew Rolling` (Morning Meadows, G major, 112), `Lantern
  Brambles` (Amber Thicket, D minor, 88, three steps to a beat) and `Thin Blue
  Air` (Frosted Heights, B minor, 126, in 3/4). A tune is a file of plain data
  in `src/sound/tunes/` and one line in the list of `src/sound/tunes.js`: voices
  with a layer, a sound, a loudness and bars written as steps (`g4` a note, `-`
  it goes on, `.` silence, `x` a hit, `c4+e4+g4` together). `readTune` refuses
  bars that are not whole and notes held over the end of the loop.
- The tune follows the play (`arrange.js`): the beat comes in with the first
  berry, a second voice at half the berries, a high voice with the last one; a
  split bursts the melody into short notes with an echo, a gather makes it whole;
  the bass lets go while every blob is in the air; a lost blob muffles the tune
  for 2.4 s; at the flag the beat stops and all other voices play the level out.
- A change never falls inside a beat: the conductor hands out one beat at a time,
  a quarter of a second ahead, and makes what was asked for at the next beat it
  has not handed out. A looping tune is never begun again; another tune (map to
  level, region to region) begins on that beat while the old one fades in 0.4 s.
- Sounds (`sfx.js`): rolling (follows the speed), landing (louder the harder),
  bump, berry, split, gather, blob lost, blob home, flag, a note for each star,
  and puffball, thorn and gate. Every pitch is a note of the key of the tune
  that plays. Music and sounds have separate ways out, each with a meter.
- Nothing is heard before the first touch or key: the audio is only made then.
  The page says so in words until then (`#sound-chip`), and the note on the
  options button shows whether sound is waiting, on or off (`body[data-sound]`).
- `Music` and `Sounds` are two switches in the options, beside `Less motion`;
  both choices are kept on the device (`dollop.music`, `dollop.sounds`).
- Pause (K, the key called Pause, or the first button of the top row) stops the
  world, the level's clock and the music; so does a hidden page, which goes on
  by itself when it is seen again. The audio's own clock is suspended, so
  everything goes on from the same moment. A pause by hand ends with K, the
  button, `Go on`, or by leaving or restarting the level.
- `src/sound` uses no DOM and no clock but the audio context's; `conductor.js`,
  `arrange.js`, `sfx.js`, `tunes.js` and `notes.js` are pure and run in Node.
- `window.dollop.snapshot().sound` tells the tune, the beat, the arrangement,
  what was heard and how loud each way is; `.paused` whether the game is paused.

## The leaderboard, in short

- A run is sent as its recording: `POST /api/runs {name, level, recording}`. The
  server plays the recording with `playRecording` (the very function the page and
  `play:` use) and enters the time and stars that gives. What does not reach the
  flag enters nothing; a recording whose last step lies beyond 180 s of play is
  refused without being played. Claimed times and stars are not even read.
- A level's table: the ten best runs, one per name: more stars, then the shorter
  time, then the earlier run. The world's table: the ten best names by the stars
  of all their levels, then by the sum of their best times.
- Every level's table starts with the house run: the level's walkthrough under
  the name `Granny Pip`, which no player can take.
- A name is 1 to 12 characters, asked once after the first level finished by
  hand, kept on the device, changed from the tables. It is always written to
  the page as text.
- `GET /api/board?level=3&name=Ann` gives both tables and the rows of that name;
  an open table is fetched again every 4 s, so another device's run shows up.
  `GET /api/run?level=3&name=Ann` gives a recording; the page plays it in its
  level like demo mode, but it opens nothing and cannot be taken over.
- When the server cannot be reached the game plays on with its own stars and
  the card and the tables say that the tables are out of reach.

## Things, in short

A thing is a rule, placed in a level file by an entry `{ kind, x, …its numbers }`.
One more of a kind is one more entry; a new kind is one module in
`src/rules/things/`, one line in `src/rules/things.js` and one drawing in
`src/view/thingArt.js`. A kind has `place(spec, world)` and may have
`before(thing, world)` (acts before the blobs move) and `after(thing, world)`.

- `puffball` `{x, width, lift}`: a dome 0.5 m high. It pushes back on each point
  of skin that sinks in; when the blob has stopped it throws it up at 1.2 × the
  speed it came down + 2.2 m/s, at most the speed that reaches `lift` metres.
- `wind` `{x, above | y, width, height, blow: [ax, ay]}`: `blow` is what it does
  to a single wholly in it; the force is the same on any blob, so a blob of n
  gets 1/n of it. It presses only on what is slower than the air (8 m/s).
- `thorns` `{x, width, above, height}`: a blob whose skin touches loses one
  single (a single is gone) and is thrown back; 0.9 s without another sting.
- `gate` `{x, height, plate, needs}`: the plate (1.2 m wide) adds up the sizes of
  the blobs standing on it; at `needs` the gate sinks in 0.9 s and stays down.

## Conventions

- `src/rules` must not import from `src/view`, `src/sound` or `src/app`, and uses no
  `Math.random`, no `Date`, no DOM.
- `src/sound` may read the rules and must not import from `src/view` or `src/app`.
- The view may read the world but must not write to it. Anything random in the
  drawing comes from a seeded generator so pictures repeat.
- Keep functions small (ESLint: complexity 8, 60 lines); no copy-paste between
  modules. Every module in `src` has a test file of the same name.
- Keep files small too: `ololo health` adds up the complexity of a whole file and
  counts the file as complex from 50 up, tests and tools included. Split a module
  by what it does before it gets there, and move its tests with it.
- `index.html` holds no code: its one script is `src/main.js`, so every module
  can be reached from code (and nothing looks unused that is not).
- The page exposes `window.dollop.snapshot()` for checks and captures only;
  `?level=2` opens a level directly (whether it is open on the map or not) and
  `?demo` starts in demo mode.
- Controls: ← → or A D hold a side; both (or Space / W / ↑) charge the bump;
  S or ↓ splits; G or Shift (held) gathers; R starts again; P turns demo mode
  on and off; K pauses and goes on; Enter or N goes on to the next level; T opens the tables;
  M or Esc goes back to the map, where the arrow keys walk the path and Enter starts a level.
  On a touch screen: the two corners tilt, Split and Gather sit between them; pause, map, demo,
  options and start again are buttons at the top (two rows on a narrow screen).
