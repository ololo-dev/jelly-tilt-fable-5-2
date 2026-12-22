// The game as the page runs it: the map and the level, steps by the clock,
// the camera, the picture, the readouts and the sounds. Everything from the
// browser is handed in, so this runs under test with stand-ins.

import { STEP_SECONDS } from '../core/constants.js';
import { starsFor } from '../core/progress.js';
import { goOn, openLevel, restart, startDemo, stepSession, stopDemo } from '../core/session.js';
import { createCamera, createView, followBlob } from './camera.js';
import { createStepClock } from './clock.js';
import { rollingSpeed, witness } from './happenings.js';
import { readouts, showReadouts, STAR_AFTER } from './hud.js';
import { mapEntries, showMap } from './map.js';
import { createMoods, faceOf, feel } from './mood.js';
import { drawMinimap } from './render/minimap.js';
import { drawScene } from './render/scene.js';
import { withLean } from './tilting.js';

/**
 * surface:  { ctx, map, mapSize, size() -> { width, height, ratio } }
 * parts:    the readout elements, see showReadouts, and `levels`, the list of the map
 * store:    { load(), save(progress) }
 * options:  { load(), save({ quiet, calm }) }: the player's choices, kept
 * sound:    see createSound
 * tilting:  see createTilting: the lean of the phone
 * asksCalm: () -> whether the device asks for reduced motion
 */
export function createApp({ session, controls, surface, parts, store, options, sound, tilting, asksCalm }) {
  const clock = createStepClock(STEP_SECONDS);
  const chosen = options.load();
  const moods = createMoods();
  const look = { seconds: 0, bones: false, sinceFinish: null, calm: false, face: (blob) => faceOf(moods, blob, session.world, look.seconds) };
  const page = { screen: 'map', asking: false, paused: false, leaning: false, touched: undefined };
  let camera = createCamera(session.world);
  let finishedAt = null;
  let kept = session.progress;
  sound.setQuiet(chosen.quiet);

  /** Less motion: the player's own choice, or else what the device asks for. */
  const calm = () => chosen.calm ?? asksCalm();
  const playing = () => page.screen === 'level' && !page.paused;

  /** Show a level from its start, if `start` did start one. */
  function play(start) {
    if (start(session) === false) return;
    camera = createCamera(session.world);
    Object.assign(page, { screen: 'level', paused: false });
    clock.rest();
  }

  /** Pause or go on. Only a level in play can be paused; time that passes meanwhile is forgotten. */
  function pause(paused) {
    page.paused = paused && page.screen === 'level' && !session.world.finished;
    clock.rest();
    sound.roll(0);
  }

  /** What the player holds: thumbs and keys, and the lean of the phone if it is on and the world is theirs. */
  function held() {
    const touched = controls.held();
    const leans = page.leaning && !session.demo;
    page.touched = leans ? touched : undefined;
    return leans ? withLean(touched, tilting.degrees(), session.world.lean) : touched;
  }

  /** One fixed step of the world, and what happened in it. */
  const step = () => witness(() => session.world, () => stepSession(session, held()));

  /** Every thing that happened has its sound; at the flag the stars earned ring one by one. */
  function hear(events) {
    for (const event of events) sound.play(event);
    if (!events.some((event) => event.kind === 'flag')) return;
    const stars = starsFor(session.world);
    const earned = Object.keys(STAR_AFTER).filter((name) => stars[name]);
    earned.forEach((name, nth) => sound.play({ kind: 'star', nth, after: STAR_AFTER[name] }));
  }

  function advance(nowMs) {
    const steps = playing() ? clock.stepsDue(nowMs) : 0;
    const events = [];
    for (let i = 0; i < steps; i++) events.push(...step());
    if (!playing()) controls.held(); // a tap while nothing moves is not kept for later
    followBlob(camera, session.world, steps * STEP_SECONDS);
    look.seconds += steps * STEP_SECONDS; // the picture's clock stands still with the world
    finishedAt = session.world.finished ? (finishedAt ?? look.seconds) : null;
    look.sinceFinish = finishedAt === null ? null : look.seconds - finishedAt;
    feel(moods, session.world, events, look.seconds);
    hear(events);
    sound.roll(playing() ? rollingSpeed(session.world) : 0);
  }

  function keep() {
    if (session.progress === kept) return;
    kept = session.progress;
    store.save(kept);
  }

  function draw() {
    const { width, height, ratio } = surface.size();
    look.calm = calm();
    surface.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawScene(surface.ctx, createView(width, height, camera, session.world, look.calm), session.world, look);
    drawMinimap(surface.map, session.world, surface.mapSize.width, surface.mapSize.height);
    showReadouts(parts, readouts(session, { ...page, bones: look.bones, quiet: chosen.quiet, calm: look.calm, canLean: tilting.possible() }));
    showMap(parts.levels, mapEntries(session));
  }

  /** Change one of the choices that are kept, and keep it. */
  function choose(name, value) {
    chosen[name] = value;
    sound.setQuiet(chosen.quiet);
    options.save(chosen);
  }

  return {
    actions: {
      restart: () => play(restart),
      demo: () => (session.demo ? stopDemo(session) : play(startDemo)),
      takeBack: () => stopDemo(session),
      goOn: () => play(goOn),
      open: (index) => play(() => openLevel(session, index)),
      map() {
        stopDemo(session);
        Object.assign(page, { screen: 'map', asking: false, paused: false });
      },
      pause: () => pause(!page.paused),
      /** The page was hidden: the world waits, paused, for the player to come back. */
      hide: () => pause(true),
      quiet: () => choose('quiet', !chosen.quiet),
      calm: () => choose('calm', !calm()),
      /** Leaning on or off. Turning it on may ask the player; it stays off if the phone says no, or says nothing. */
      async lean() {
        if (page.leaning) tilting.turnOff();
        page.leaning = !page.leaning && (await tilting.turnOn());
      },
      bones() {
        look.bones = !look.bones;
      },
      ask(asking) {
        page.asking = asking;
      },
      forget() {
        session.progress = {};
        page.asking = false;
      },
    },
    /** One picture: catch the world up with the clock, keep what was earned, then draw. */
    frame(nowMs) {
      advance(nowMs);
      keep();
      draw();
    },
  };
}
