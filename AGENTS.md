# Dollop

A browser game where the player never touches the hero. Dollop, a soft spoonful
of raspberry jam, rests in a level of hills seen from the side. The player tilts
the whole world to make it roll and bumps the world to make it jump. Berries
make it grow; it bursts into singles to pass a squeeze and gathers again on the
other side. On the way it meets puffballs that throw it, wind that carries the
light, thorns that cost a single and gates that open under weight. Twelve levels
stand on a drawn map; each gives up to three stars, and what was earned is kept.
Finished runs go to a leaderboard shared by everyone on the same server, which
plays every run itself before it enters it.

## Commands

run: `npm start`
test: `npm test`
coverage: `npm run coverage`
play: `node bin/play.js`

- `npm start` serves the game at <http://localhost:8137> (set `PORT` to move it)
  and keeps the leaderboard in `data/board.json` (set `BOARD_FILE` to move it).
- `npm test` runs the unit tests with Node's own test runner: no browser needed.
- `npm run coverage` runs the same tests under c8 and writes `coverage/`.
- `node bin/play.js` plays every level's walkthrough with no browser and prints
  one line of JSON for each:
  `{"level":4,"name":"Whistling Gap","finished":true,"time":…,"bumps":…,"berries":…,"of":…,"arrived":…,"things":["wind"],"stars":3}`.
- `npm run test:browser` checks the scenarios that need a real page (layout on
  narrow screens, real keys and touches, the page's clock) in headless Chromium.
- `npm run capture` records the screencasts and stills of `docs/` (`node tools/capture.js split`
  records one folder).
- `node tools/shot.js <dir> [--size 375x667] [--touch] [--video x.webm] step…`
  takes any picture or recording of the running game (steps: see `tools/browser.js`).
- `npm run lint` checks the code with ESLint.

Install once with `npm install`. Playwright is pinned to 1.65.2, whose Chromium
is already on this machine; do not download browsers.

## Stack

- Plain JavaScript ES modules, no build step. The browser and Node load the very
  same files, so the rules the page plays by are the rules the tests and the
  `play:` command run.
- Canvas 2D for the world, HTML and CSS for the readouts and the touch controls.
- No physics library: the soft body is about a hundred lines of our own.
- Dev tools only: `c8` (coverage), `eslint`, `playwright` (browser tests, captures).

## Layout

```
index.html, styles.css   the page: one canvas, readouts, touch controls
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
                           berries, lost and home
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
src/view/                the drawing. Reads world state, never changes it.
  palette.js               colour roles (one light, value groups, one loud colour)
  ink.js                   the hand in the line: seeded noise, brush strokes
  camera.js                world-to-screen transform that leans with the tilt
                           and backs off to keep every blob in view
  scenery.js               sky, far hills, ground, rocks, hollows, pits, flag
  berryArt.js              the berries
  thingArt.js              the things: cap, moving air, bramble, slab with pips
  actor.js                 a blob's acting: poses of the face, eased, blinks, gaze
  blobArt.js               a blob drawn over its ring; arrows to blobs out of view
  effects.js               dust, ticks, bits, numbers: answers to world events
  renderer.js              one frame, back to front; routes events to answers
  mapArt.js                the map as a picture: ridges, path, landmarks, laid out for a screen
src/app/                 the browser glue
  clock.js                 fixed steps owed by the wall clock
  input.js                 keys and touch into one {left, right, split, gather}
  session.js               which level is open, its world, who holds it; records the run
  store.js                 keeps progress and the player's name in the browser
  boardClient.js           asks the server for tables, sends runs; null when out of reach
  nameAsk.js               the question for a name: once, 1 to 12 characters
  sender.js                sends a finished run; the line on the card about its place
  boardScreen.js           the tables on the page: a level's, the world's, watch a run
  mapScreen.js             the map on the page: a button for every level in the picture
  hud.js                   readouts, little map, charge meter, hints, the card with the stars
  game.js                  startGame(window): map or level, wires it all to the page
bin/play.js              the `play:` command
tools/serve.js           the server for `run:`: the game's files and the leaderboard
tools/browser.js         headless Chromium on the real game: films, snapshots
tools/shot.js            any picture or recording, from the command line
tools/capture.js         the screencasts and stills of docs/
tools/browser-check.js   scenario checks against the real page
test/                    unit tests (node:test), one file per module
test/helpers/            driving a world; stand-ins for canvas and page
docs/demo/, docs/split/, docs/things/, docs/world/, docs/board/   recordings of the game, with stills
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

- `src/rules` must not import from `src/view` or `src/app`, and uses no
  `Math.random`, no `Date`, no DOM.
- The view may read the world but must not write to it. Anything random in the
  drawing comes from a seeded generator so pictures repeat.
- Keep functions small (ESLint: complexity 8, 60 lines); no copy-paste between
  modules. Every module in `src` has a test file of the same name.
- The page exposes `window.dollop.snapshot()` for checks and captures only;
  `?level=2` opens a level directly (whether it is open on the map or not) and
  `?demo` starts in demo mode.
- Controls: ← → or A D hold a side; both (or Space / W / ↑) charge the bump;
  S or ↓ splits; G or Shift (held) gathers; R starts again; P turns demo mode
  on and off; Enter or N goes on to the next level; T opens the tables; M or Esc goes back to the
  map, where the arrow keys walk the path and Enter starts a level. On a touch screen: the two
  corners tilt, Split and Gather sit between them.
