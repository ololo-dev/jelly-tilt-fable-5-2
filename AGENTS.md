# Jub Rolls

A browser game where the player never touches the hero. Jub, a soft drop of
plum jelly, rests on a floating island seen from the side. The player tilts
the whole island to make Jub roll and bumps it to make Jub jump. Berries make
Jub grow, a split bursts it into singles, a gather joins them again. Twelve
levels on a map, with drums, wind, thorns and rafts in the way, three stars
to earn on each, and progress that is kept. Jub has a face that shows what
happens to it, every happening has a sound, the game can be paused, a phone
can be leaned to tilt the island, and the picture can be calmed for players
who ask for less motion.

## Commands

```
run: node bin/serve.js
test: node --test
coverage: node --test --experimental-test-coverage
play: node bin/play.js
```

- `run:` serves the game at http://localhost:5173 (set `PORT` to change it; if
  the port is taken a free one is picked and printed). `/?level=3` opens that
  level if it is open; `/?demo` starts the walkthrough of the level.
- `test:` runs the unit tests with Node's own test runner. Nothing to install.
- `coverage:` runs the same tests with Node's coverage report.
- `play:` plays the walkthrough of every level with no browser and prints one
  line of JSON for each:
  `{"level":7,"name":"Skipping Drums","finished":true,"time":…,"bumps":…,"berries":…,"of":…,"arrived":…,"things":["thorns","bouncer"],"stars":3}`.
- `npm run record` (needs `npm install` first, for Playwright) records the
  screencasts and stills in `docs/`; `node scripts/record.js life` records
  one folder.

## Stack

- Plain JavaScript ES modules, no build step and no runtime dependencies. The
  browser loads `src/` as it is; Node runs the same files.
- Node 22 or newer: `node:test` for tests, `node:http` for the static server.
- Canvas 2D for the picture, DOM for the readouts, the map and the controls.
- Web Audio for the sounds: oscillators and noise, made in `src/ui/sound.js`.
  No sound file is loaded.
- Playwright is the only dev dependency. It is used by `scripts/record.js` and
  by nothing else.
- No physics library: the soft body is about 200 lines in `src/core/blob.js`.

## Layout

```
index.html, styles.css   the page: canvas, readouts, map, finish card, touch pads
bin/serve.js             run:  static file server
bin/play.js              play: every walkthrough without a browser
src/core/                the rules of the world. No DOM, no canvas, no clock.
  constants.js           the numbers of the brief (gravity, tilt, bump, step)
  lean.js                tilt angle -> gravity direction
  terrain.js             ground lines, stones and boxes: nearest surface of a point
  blob.js                the soft body: ring of points, springs, pressure, size
  crowd.js               several blobs: pushing apart, burst into singles, join
  world.js               one level in play: tilt, bump, split, gather, berries, home, lost
  things/                the kinds of thing a level can place
    index.js             the registry: place a level's things, let them act
    bouncer.js           a drum: ground that bounces
    wind.js              a box of moving air
    thorns.js            a patch that costs a single
    platform.js          a raft, a lift or a tray that moves
  walkthrough.js         recorded tilts, bumps, splits and gathers -> held keys
  progress.js            stars, best times, which levels are open
  session.js             what the page and `play:` both drive: levels, restart, demo
  levels/                one file for each level, and index.js with their order
src/ui/                  the browser side. Reads the world, never changes rules.
  main.js                finds the page's elements and starts the app
  app.js                 one frame: steps by the clock, camera, picture, readouts, sounds;
                         pause, and the player's choices
  clock.js               wall time -> fixed steps
  controls.js            keys and touch pads -> held controls and actions
  tilting.js             the lean of the phone -> the tilt controls to hold
  happenings.js          what happened in a step: landings, bumps, berries, splits, ...
  mood.js                how each blob feels: its face, its gaze, its blink, its jiggle
  sound.js               the voices of the happenings and the rumble of rolling
  camera.js              follow the blobs, lean the picture, jolt on a bump; or stay calm
  hud.js                 readouts: time, par, counts, charge, the stars of the finish card
  map.js                 the map of levels
  store.js               progress and settings kept in the browser's storage
  render/                canvas drawing: sky, island, things, props, flag, jub, pull (the
                         arrows of gravity), pointers, minimap
test/                    node:test suites, one per module; helpers.js has the stand-ins
scripts/record.js        records docs/ with Playwright
docs/                    a screencast (webm) and stills for each round: demo, split,
                         things, world, life
```

## Rules of the world

- Units are metres and seconds; x runs right, y runs up.
- The world moves in fixed steps of 1/120 s (`STEP_RATE`), each split into four
  substeps for the springs. The page turns wall time into steps in
  `src/ui/clock.js`: a slow page draws fewer pictures, not a slower game.
- The rules run in the level's own frame. Tilting does not move the ground; it
  turns gravity by the tilt angle (`src/core/lean.js`), and the picture is
  drawn turned by the same angle so that gravity always points down the screen.
- A blob is a ring of 20 point masses. Neighbours are tied by edge springs,
  second neighbours by brace springs, and points a third of the way round by
  struts. The pressure of the area inside pushes out on every edge and rises
  when the blob is squashed. The ground acts on each point on its own: a point
  under a surface is put back on it, loses its speed into it and is slowed
  along it by friction.
- A blob of size n has n times the body of a single and is √n metres across.
  Its springs, pressure and mass grow with it, so it is as soft as a single; on
  the ground it is heavier going, so a grown blob does not roll over a ledge on
  a run-up alone.
- A berry is eaten by the blob that touches it. Split bursts every blob into
  singles, which push apart. While gather is held, blobs that touch join and
  their sizes add up. A blob within 1 m of the flag has arrived; one that falls
  10 m below the lowest ground is lost. When none is left the level is
  finished, or starts over if none arrived.
- A stone is a solid box; with `opensFor: n` it is a gate that gives way when
  a blob of at least that size leans on it. A stone hung 1.3 m over the ground
  is a squeeze: singles pass, a blob of three or more does not.
- A blob is "on the ground" when a point touched a surface that faces up
  during the last step, or when it is on a drum. Only then does a bump throw it.
- The core uses only `+ - * /` and `Math.sqrt`, so every JS engine gets the
  same numbers and every walkthrough always ends on the same step.
- The clock of a level starts with its first key.

## Things

A thing is a rule in `src/core/things/`: `place(spec, terrain)` makes it from
its entry in the level, `act(thing, world)` runs every step, on every blob the
same way. A level places things as it places berries:

```js
things: [
  { kind: 'bouncer', x: 11.5, y: 2.5, width: 4, height: 0.5, bounce: 2.4 },
  { kind: 'wind', x: 38, y: -4, width: 5, height: 14, push: [0, 13] },
  { kind: 'thorns', x: 24, y: 6.5, width: 2.5, height: 0.4 },
  { kind: 'platform', x: 50, y: 5.5, width: 4, height: 5, to: [50, 1.5], seconds: 3, rest: 2.5 },
],
```

- `bouncer`: a drum. The box is the give of its skin. It pushes back on every
  point in it, harder the deeper, and `bounce` times as hard on the way up: a
  blob that drops on it leaves faster than it came, one that rolls on is held.
- `wind`: the points inside the box are pushed by `push` (m/s² for a single).
  A grown blob has less skin for its weight and is pushed less.
- `thorns`: a blob that comes down on the patch loses one single and is thrown
  off it, away from the middle of the patch.
- `platform`: a solid box that glides to `to` in `seconds`, rests `rest`
  seconds and glides back. With a `rim` it is a tray with a wall on each end.

One more thing of a kind is one more entry; a new kind is a new file and a line
in `things/index.js`, plus its picture in `src/ui/render/things.js`.

## Levels, stars and progress

- A level is a file in `src/core/levels/`: `id`, `name`, `ground` (one line of
  points, or several with pits between them), `stones`, `startX`, `flagX`,
  `par`, `berries`, `things` and `walkthrough`. A new level is a new file and
  a line in `levels/index.js`.
- A walkthrough is a list of events, each at its own step:
  `{ step, tilt: 'left' | 'right' | 'level' }`, `{ step, bump: steps }`,
  `{ step, split: true }`, `{ step, gather: steps }`. Demo mode and `play:`
  feed it through the same `stepSession` the player's keys go through.
- Up to three stars a level: finishing, every berry, and the par time. Every
  walkthrough earns all three, and no level is finished by holding one key
  (`test/levels.test.js` checks both for every level).
- A level opens when the one before it is finished. Stars and best times are
  kept in the browser's `localStorage`. A level the demo finished opens the
  next one, but stars and times are kept only for the player's own runs.

## Life

Everything in this section is on the page's side. The rules know nothing of
it, and `play:` prints what it printed before it was there.

- `happenings.js` takes a note of the world before a step and compares it
  with the world after: `land` (with the speed of the fall), `bump`, `berry`,
  `split`, `gather`, `sting`, `lost`, `home`, `flag`. The faces and the sounds
  both go by this list.
- `mood.js` keeps a mood for each blob. A reaction (stung, eating, gathered,
  split, a hard landing) shows for a moment; otherwise the face says what the
  blob is doing: bracing for a bump, squeezed out of shape, flying, pushing at
  something it cannot pass, looking around, dozing, rolling. The eyes follow
  the way it goes or the nearest berry. Each blob has a quirk of its own that
  shifts when it reacts and when it blinks, so singles do not react as one.
  The face is drawn at a point that lags and swings back like the jelly.
- `sound.js` builds its audio graph on the player's first touch or key
  (`wake()`); before that nothing can sound. A landing is a thud of noise,
  louder the faster the fall; rolling is a rumble whose loudness and pitch
  follow the speed of the fastest blob on the ground; the other happenings
  and each star are short notes. One control (Q, or Sound) turns it all off.
- Pause (Space, or the ❙❙ button): the world takes no steps, the level's
  clock and the picture's own clock stand still, and the time away is not
  played when the game goes on. A hidden page pauses the game.
- Leaning the phone (`tilting.js`): from the device's beta and gamma comes
  how far the right edge of the screen hangs below the left, in degrees, the
  same lying flat or held up, upright or on its side. The world is taken
  there by holding the tilt control of that side until it arrives, so the
  rules are untouched; a thumb on a pad takes the tilt back, and bump, split
  and gather stay on the pads. The control shows only on a touch device that
  reports how it is held, and goes away if the device, once asked, says
  nothing.
- Less motion (C, or Less motion; on from the start if the device asks for
  reduced motion): the level is drawn upright, nothing jolts, the clouds and
  the cards stand still, and an arrow under every blob shows which way
  gravity pulls and leans as the world tilts.
- Sound off and less motion are kept in `localStorage`, apart from progress.
  The options (sound, leaning, less motion, show ring) are on the map and
  come up while the game is paused.

## Controls

| | keys | touch |
|---|---|---|
| tilt left / right | ← → or A D | the two pads in the bottom corners |
| bump | hold both tilts, let go | hold both pads, let go |
| split | ↑ or W | the Split pad |
| gather | hold ↓ or S | hold the Gather pad |
| start again | R | ↺ button |
| next level (after the flag) | N or Enter | Next level button |
| map | M | Map button |
| demo mode on / off | P | ▶ button |
| pause / go on | Space | ❙❙ button, Go on |
| sound on / off | Q | Sound, on the map and while paused |
| lean the phone to tilt | | Lean phone, on the map and while paused |
| less motion on / off | C | Less motion, on the map and while paused |
| show the ring and springs | B | Show ring, while paused |

While the demo plays, P, Escape or any tilt takes the world back.

## Conventions

- Keep `src/core` free of browser globals; tests import it directly.
- Every module has a test file of the same name in `test/` (the drawing
  modules share `render.test.js`, the level files `levels.test.js`).
- What the browser gives (canvas, storage, audio, the device's lean, the
  wish for less motion) is handed to `createApp`, so the app runs under test
  with the stand-ins of `test/helpers.js`.
- Small functions, no duplication: shared test helpers live in
  `test/helpers.js`.
