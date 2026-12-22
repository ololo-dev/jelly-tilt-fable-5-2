import assert from 'node:assert/strict';
import { test } from 'node:test';
import { level1 } from '../src/core/levels/level1.js';
import { createSession } from '../src/core/session.js';
import { createApp } from '../src/ui/app.js';
import { createControls } from '../src/ui/controls.js';
import { fakeCanvas, fakeParts, fakeSound, fakeStore, fakeTilting, flatLevel, placeBlob, shortLevels } from './helpers.js';

const short = shortLevels(2);

/**
 * The app on a phone-sized stand-in page, showing the map. `device` is what
 * the page finds: { chosen: the kept choices, asksCalm, tilting: see fakeTilting }.
 */
function page(levels = [level1], progress = {}, device = {}) {
  const made = {
    session: createSession(levels, progress),
    controls: createControls(),
    scene: fakeCanvas(),
    map: fakeCanvas(),
    parts: fakeParts(),
    store: fakeStore(progress),
    options: fakeStore({ quiet: false, calm: null, ...device.chosen }),
    sound: fakeSound(),
    tilting: fakeTilting(device.tilting),
    asksCalm: () => device.asksCalm === true,
  };
  const surface = { ctx: made.scene.ctx, map: made.map.ctx, mapSize: { width: 168, height: 30 }, size: () => ({ width: 390, height: 844, ratio: 2 }) };
  return { ...made, app: createApp({ ...made, surface }) };
}

/** The same, with the first level opened from the map. */
function playing(...args) {
  const made = page(...args);
  made.app.actions.open(0);
  return made;
}

/** Hold right until the short level is finished. */
function finish({ app, controls, session }, fromMs = 0) {
  controls.press('right', 'test');
  for (let ms = fromMs; ms <= fromMs + 5000; ms += 100) app.frame(ms);
  controls.release('right', 'test');
  assert.equal(session.world.finished, true);
}

test('the game opens on the map: nothing moves until a level is started from it', () => {
  const { app, controls, session, parts } = page();
  controls.press('right', 'test');
  app.frame(0);
  app.frame(500);
  assert.equal(session.world.steps, 0);
  assert.equal(parts.root.dataset.screen, 'map');
  assert.ok(parts.levels.innerHTML.includes('First Hills'));
  app.actions.open(0);
  app.frame(600);
  assert.equal(parts.root.dataset.screen, 'level');
});

test('a closed level is not started from the map', () => {
  const { app, parts } = page(short);
  app.actions.open(1);
  app.frame(0);
  assert.equal(parts.root.dataset.screen, 'map');
});

test('a picture catches the world up with the clock and draws it', () => {
  const { app, controls, session, scene, map, parts } = playing();
  controls.press('right', 'test');
  app.frame(1000);
  app.frame(1500);
  assert.equal(session.world.steps, 60);
  assert.deepEqual(scene.calls[0], ['setTransform', 2, 0, 0, 2, 0, 0]);
  assert.ok(scene.count('bezierCurveTo') > 0);
  assert.ok(map.count('arc') > 0);
  assert.equal(parts.time.textContent, '0.50');
});

test('slow pictures cover the same ground as fast ones', () => {
  const [fast, slow] = [playing(), playing()];
  for (const { controls } of [fast, slow]) controls.press('right', 'test');
  for (let ms = 0; ms <= 2000; ms += 10) fast.app.frame(ms);
  for (let ms = 0; ms <= 2000; ms += 250) slow.app.frame(ms);
  assert.equal(slow.session.world.steps, fast.session.world.steps);
  assert.deepEqual(slow.session.world.blobs[0].points, fast.session.world.blobs[0].points);
});

test('the actions start again, toggle the demo, take the world back and show the ring', () => {
  const { app, session, parts } = playing();
  app.frame(0);
  app.frame(500);
  app.actions.restart();
  assert.equal(session.world.steps, 0);
  app.actions.demo();
  assert.equal(session.demo, true);
  app.actions.demo();
  assert.equal(session.demo, false);
  app.actions.demo();
  app.actions.takeBack();
  assert.equal(session.demo, false);
  app.actions.bones();
  app.frame(600);
  assert.equal(parts.bonesButton.attributes['aria-pressed'], 'true');
});

test('reaching the flag starts the confetti; starting again clears it', () => {
  const { app, session, scene } = playing();
  app.frame(0);
  app.frame(100);
  const before = scene.count('fillRect');
  placeBlob(session.world, 46.5, 2.2);
  app.frame(200);
  app.frame(700);
  assert.equal(session.world.finished, true);
  assert.ok(scene.count('fillRect') - before > 20);
  app.actions.restart();
  const cleared = scene.count('fillRect');
  app.frame(800);
  assert.equal(scene.count('fillRect') - cleared, 1); // only the sky
});

test('paused, nothing in the level moves and its clock stops; it goes on from the same moment', () => {
  const { app, controls, session, parts } = playing();
  controls.press('right', 'test');
  app.frame(0);
  app.frame(500);
  app.actions.pause();
  const [steps, points] = [session.world.steps, JSON.stringify(session.world.blobs[0].points)];
  for (let ms = 600; ms <= 9000; ms += 100) app.frame(ms);
  assert.deepEqual([session.world.steps, JSON.stringify(session.world.blobs[0].points)], [steps, points]);
  assert.deepEqual([parts.root.dataset.paused, parts.time.textContent], ['true', '0.50']);
  app.actions.pause();
  app.frame(9100);
  assert.equal(session.world.steps, steps, 'no jump: the time away is not played');
  app.frame(9200);
  assert.equal(session.world.steps, steps + 12);
  assert.equal(parts.root.dataset.paused, 'false');
});

test('the picture stands still with the world while paused', () => {
  const { app, scene } = playing();
  const drawn = (ms) => {
    const from = scene.calls.length;
    app.frame(ms);
    return JSON.stringify(scene.calls.slice(from));
  };
  drawn(0);
  assert.notEqual(drawn(300), drawn(600), 'the clouds drift');
  app.actions.pause();
  assert.equal(drawn(900), drawn(4000));
});

test('a hidden page pauses the game, and stays paused until the player goes on', () => {
  const { app, session, parts } = playing();
  app.frame(0);
  app.actions.hide();
  app.actions.hide();
  app.frame(5000);
  app.frame(5100);
  assert.deepEqual([session.world.steps, parts.root.dataset.paused], [0, 'true']);
  app.actions.pause();
  app.frame(5200);
  app.frame(5300);
  assert.equal(session.world.steps, 12);
});

test('only a level in play can be paused; starting one, or leaving for the map, ends the pause', () => {
  const made = page(short);
  made.app.actions.pause();
  made.app.frame(0);
  assert.equal(made.parts.root.dataset.paused, 'false', 'not on the map');
  made.app.actions.open(0);
  made.app.actions.pause();
  made.app.actions.restart();
  made.app.frame(10);
  assert.equal(made.parts.root.dataset.paused, 'false');
  made.app.actions.pause();
  made.app.actions.map();
  made.app.frame(20);
  assert.equal(made.parts.root.dataset.paused, 'false');
  made.app.actions.open(0);
  finish(made, 100);
  made.app.actions.hide();
  made.app.frame(6000);
  assert.equal(made.parts.root.dataset.paused, 'false', 'nor after the flag');
});

test('a tap while the game is paused is not played when it goes on', () => {
  const { app, controls, session } = playing();
  app.frame(0);
  app.actions.pause();
  controls.press('right', 'test');
  controls.release('right', 'test');
  app.frame(100);
  app.actions.pause();
  app.frame(200);
  app.frame(300);
  assert.deepEqual([session.world.clockSteps, session.world.lean], [0, 0]);
});

test('what happens in the level is heard: rolling, a bump, a landing, the flag and each star', () => {
  const made = playing([flatLevel({ id: 1, flagX: 16, par: 20 })]);
  const { app, controls, sound } = made;
  controls.press('right', 'test');
  app.frame(0);
  app.frame(800);
  assert.ok(sound.rolled.at(-1) > 1, 'rolling follows the speed');
  controls.press('left', 'test');
  app.frame(1200);
  controls.release('left', 'test');
  for (let ms = 1300; ms <= 9000; ms += 100) app.frame(ms);
  assert.equal(made.session.world.finished, true);
  assert.deepEqual(sound.kinds().filter((kind) => kind !== 'land'), ['bump', 'home', 'flag', 'star', 'star', 'star']);
  const [bump, land] = ['bump', 'land'].map((kind) => sound.played.find((event) => event.kind === kind));
  assert.ok(bump.strength > 0.7 && land.speed > 3);
  const stars = sound.played.filter((event) => event.kind === 'star');
  assert.deepEqual(stars.map((star) => [star.nth, star.after]), [[0, 0.35], [1, 0.8], [2, 1.25]]);
});

test('only the stars that were earned ring', () => {
  const made = playing([flatLevel({ id: 1, flagX: 7, par: 0.5, berries: [[1.2, 30]] })]);
  finish(made);
  assert.deepEqual(made.sound.played.filter((event) => event.kind === 'star').map((star) => star.nth), [0]);
});

test('the rumble of rolling stops when the game is paused, hidden or left for the map', () => {
  const { app, controls, sound } = playing();
  controls.press('right', 'test');
  app.frame(0);
  app.frame(900);
  app.actions.pause();
  assert.equal(sound.rolled.at(-1), 0, 'at once: a hidden page draws no more pictures');
  app.frame(1000);
  assert.equal(sound.rolled.at(-1), 0);
  app.actions.pause();
  app.frame(1100);
  app.frame(1200);
  assert.ok(sound.rolled.at(-1) > 1);
  app.actions.map();
  app.frame(1300);
  assert.equal(sound.rolled.at(-1), 0);
});

test('sound off is one control, and the choice is kept', () => {
  const { app, options, sound, parts } = playing();
  assert.equal(sound.quiet, false);
  app.actions.quiet();
  app.frame(0);
  assert.deepEqual([sound.quiet, parts.soundButton.attributes['aria-pressed']], [true, 'false']);
  assert.deepEqual(options.saved, [{ quiet: true, calm: null }]);
  app.actions.quiet();
  assert.deepEqual([sound.quiet, options.saved.at(-1).quiet], [false, false]);
});

test('a game opened with sound off is silent from the start', () => {
  assert.equal(page([level1], {}, { chosen: { quiet: true } }).sound.quiet, true);
});

/** The angle the level is drawn at in the last picture, and whether an arrow shows gravity. */
function lastPicture({ app, scene }, ms) {
  const from = scene.calls.length;
  app.frame(ms);
  const calls = scene.calls.slice(from);
  return { turned: calls.find((call) => call[0] === 'rotate')[1], strokes: calls.filter((call) => call[0] === 'stroke').length };
}

test('less motion draws the level upright and shows the pull of gravity; the choice is kept', () => {
  const made = playing();
  made.controls.press('right', 'test');
  made.app.frame(0);
  const lively = lastPicture(made, 600);
  assert.ok(Math.abs(lively.turned) > 0.5);
  made.app.actions.calm();
  const calm = lastPicture(made, 700);
  assert.equal(Math.abs(calm.turned), 0);
  assert.equal(calm.strokes, lively.strokes + 2);
  assert.equal(made.parts.root.dataset.calm, 'true');
  assert.deepEqual(made.options.saved, [{ quiet: false, calm: true }]);
  assert.ok(made.session.world.lean === 1, 'the world itself tilts as before');
});

test('a device that asks for reduced motion gets it, until the player chooses otherwise', () => {
  const made = playing([level1], {}, { asksCalm: true });
  made.app.frame(0);
  assert.equal(made.parts.root.dataset.calm, 'true');
  made.app.actions.calm();
  made.app.frame(10);
  assert.equal(made.parts.root.dataset.calm, 'false');
  assert.deepEqual(made.options.saved, [{ quiet: false, calm: false }]);
  const kept = playing([level1], {}, { asksCalm: false, chosen: { calm: true } });
  kept.app.frame(0);
  assert.equal(kept.parts.root.dataset.calm, 'true');
});

test('with leaning on, the world tilts to the side the phone leans, degree for degree', async () => {
  const { app, session, tilting, parts } = playing([level1], {}, { tilting: { degrees: 12 } });
  app.frame(0);
  app.frame(1000);
  assert.deepEqual([session.world.lean, parts.root.dataset.canLean], [0, 'true'], 'not before it is turned on');
  await app.actions.lean();
  app.frame(1100);
  app.frame(2000);
  assert.ok(Math.abs(session.world.lean * 30 - 12) <= 0.5, `the world is at ${session.world.lean * 30} degrees`);
  assert.deepEqual([parts.leanButton.attributes['aria-pressed'], parts.padRight.attributes['aria-pressed']], ['true', 'false']);
  tilting.lean = -45;
  app.frame(3000);
  assert.equal(session.world.lean, -1, 'as far as thirty degrees and no further');
  tilting.lean = 0;
  app.frame(4000);
  assert.equal(session.world.lean, 0, 'held level, the world swings back');
  assert.equal(session.world.bumps, 0);
});

test('while the phone leans the world the pads still bump, split and gather', async () => {
  const { app, controls, session, tilting, parts } = playing([level1], {}, { tilting: { degrees: 20 } });
  await app.actions.lean();
  app.frame(0);
  controls.press('left', 'thumb');
  controls.press('right', 'thumb');
  controls.press('gather', 'thumb');
  app.frame(500);
  assert.equal(session.world.charge, 1);
  assert.deepEqual([parts.padLeft.attributes['aria-pressed'], parts.padGather.attributes['aria-pressed']], ['true', 'true']);
  controls.releaseAll();
  app.frame(600);
  assert.equal(session.world.bumps, 1);
  await app.actions.lean();
  app.frame(2000);
  assert.deepEqual([tilting.on, session.world.lean, parts.leanButton.attributes['aria-pressed']], [false, 0, 'false']);
});

test('the lean of the phone does not take the world from the demo', async () => {
  const { app, session } = playing([level1], {}, { tilting: { degrees: -25 } });
  await app.actions.lean();
  app.actions.demo();
  app.frame(0);
  app.frame(1000);
  assert.deepEqual([session.demo, session.world.lean], [true, 1]);
});

test('a phone that says no stays off; a device that cannot lean shows no control for it', async () => {
  const refused = playing([level1], {}, { tilting: { degrees: 20, allowed: false } });
  await refused.app.actions.lean();
  refused.app.frame(0);
  refused.app.frame(1000);
  assert.deepEqual([refused.session.world.lean, refused.parts.leanButton.attributes['aria-pressed']], [0, 'false']);
  const desk = playing([level1], {}, { tilting: { possible: false } });
  desk.app.frame(0);
  assert.equal(desk.parts.root.dataset.canLean, 'false');
});

test('what a finished level earned is kept, once', () => {
  const made = playing(short);
  finish(made);
  assert.equal(made.store.saved.length, 1);
  assert.equal(made.store.saved[0][1].stars, 3);
  made.app.frame(6000);
  assert.equal(made.store.saved.length, 1);
  assert.equal(made.parts.root.dataset.next, 'true');
  assert.equal(made.parts.starPar.dataset.earned, 'true');
});

test('from the page after a level the player goes on, plays again or returns to the map', () => {
  const made = playing(short);
  finish(made);
  made.app.actions.goOn();
  assert.equal(made.session.index, 1);
  made.app.frame(6100);
  assert.equal(made.parts.level.textContent, 'Level 2, Short 2');
  finish(made, 6200);
  made.app.actions.restart();
  assert.deepEqual([made.session.index, made.session.world.finished], [1, false]);
  made.app.actions.map();
  made.app.frame(12000);
  assert.equal(made.parts.root.dataset.screen, 'map');
  assert.match(made.parts.levels.innerHTML, /Short 2, 3 stars/);
});

test('going back to the map stops the demo', () => {
  const { app, session } = playing();
  app.actions.demo();
  app.actions.map();
  assert.equal(session.demo, false);
});

test('progress is forgotten only after asking, and the map closes up again', () => {
  const made = playing(short, { 1: { stars: 3, best: 4 }, 2: { stars: 1, best: 9 } });
  made.app.actions.map();
  made.app.actions.ask(true);
  made.app.frame(0);
  assert.equal(made.parts.root.dataset.asking, 'true');
  made.app.actions.ask(false);
  made.app.frame(10);
  assert.deepEqual([made.parts.root.dataset.asking, made.store.saved.length], ['false', 0]);
  made.app.actions.ask(true);
  made.app.actions.forget();
  made.app.frame(20);
  assert.deepEqual(made.store.saved, [{}]);
  assert.equal(made.parts.root.dataset.asking, 'false');
  assert.match(made.parts.levels.innerHTML, /Short 2, 0 stars, Closed" disabled/);
});
