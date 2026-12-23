import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrangementOf, mapArrangement } from '../src/sound/arrange.js';
import { tuneFor } from '../src/sound/tunes.js';
import { BASE, REST, meadow } from './helpers/conducting.js';
import { startedBetween } from './helpers/fakeAudio.js';
import { start } from './helpers/playing.js';

const map = tuneFor('map');

const BEAT = 60 / meadow.tempo;

// The notes of the tune: oscillators that are not the rolling's endless hiss.
const notesBetween = (ctx, from, to) => startedBetween(ctx, from, to).filter((node) => node.kind === 'oscillator');

test('the music is handed to the context a little ahead of time, beat by beat', () => {
  const { ctx, player, run } = start();
  player.pump();
  assert.equal(player.state().beats, 1, 'the first beat at once');
  assert.ok(notesBetween(ctx, 0, BEAT).length > 0);
  assert.equal(notesBetween(ctx, BEAT + 0.07, 100).length, 0, 'and nothing far ahead');
  run(4);
  const state = player.state();
  assert.ok(Math.abs(state.beats - 4 / BEAT) <= 1.01, `about ${4 / BEAT} beats in four seconds: ${state.beats}`);
  assert.ok(state.nextBeatAt > ctx.currentTime, 'always ahead of the clock');
  assert.equal(state.tune, 'Dew Rolling');
});

test('a change asked for between pictures begins on a beat that has not been handed out', () => {
  const { ctx, player, run } = start();
  run(1);
  const before = player.state();
  player.ask(meadow, arrangementOf({ ...REST, mass: 2, eaten: 1 }));
  assert.equal(player.state().arrangement, before.arrangement, 'not at once');
  assert.notEqual(player.state().asked, before.arrangement);
  const changeAt = before.nextBeatAt;
  run(1);
  assert.equal(player.state().arrangement, player.state().asked);
  const drums = ctx.made.filter((node) => node.kind === 'hiss' && node.startedAt > 0.1 && node.stoppedAt !== null);
  assert.ok(drums.length > 0 && drums.every((node) => node.startedAt >= changeAt - 1e-9), 'the new voice begins at the beat, not before');
});

test('while the context is suspended nothing is handed out, and the music goes on from the same beat', () => {
  const { ctx, player, run } = start();
  run(2);
  const before = player.state();
  const made = ctx.made.length;
  const stoodAt = ctx.currentTime;
  ctx.suspend();
  run(30);
  assert.equal(ctx.currentTime, stoodAt, 'the clock of the audio stands still');
  assert.deepEqual({ ...player.state(), loud: 0 }, { ...before, loud: 0 }, 'not a beat was counted');
  assert.equal(ctx.made.length, made, 'and not a note was made');
  ctx.resume();
  run(1);
  const after = player.state();
  assert.ok(Math.abs((after.beats - before.beats) - 1 / BEAT) <= 1.01, 'it goes on at its tempo');
  assert.ok(Math.abs(after.nextBeatAt - (before.nextBeatAt + (after.beats - before.beats) * BEAT)) < 1e-9, 'on the same grid of beats: no time was lost and none was made up');
});

test('with the music switched off the beats are counted in silence; switched on, it is where it would have been', () => {
  const silent = start({ music: false, sounds: true });
  const loud = start();
  silent.run(3);
  loud.run(3);
  assert.equal(notesBetween(silent.ctx, 0, 100).length, 0);
  assert.equal(silent.player.state().beats, loud.player.state().beats);
  silent.player.turnOn('music', true);
  silent.run(1);
  loud.run(1);
  assert.ok(notesBetween(silent.ctx, 3, 100).length > 0);
  assert.equal(silent.player.state().bar, loud.player.state().bar);
  assert.equal(silent.player.state().beat, loud.player.state().beat);
});

test('the sounds of the play are made at once, and only when they are switched on', () => {
  const { ctx, player, run } = start();
  run(1);
  const made = ctx.made.length;
  player.events([{ type: 'eat', blob: 1 }], { eaten: 1, of: 5 });
  const fresh = ctx.made.slice(made).filter((node) => node.kind === 'oscillator');
  assert.ok(fresh.length > 0 && fresh.every((node) => node.startedAt >= ctx.currentTime && node.startedAt < ctx.currentTime + 0.2));
  assert.deepEqual(player.state().heard, ['eat']);
  player.turnOn('sounds', false);
  const quiet = ctx.made.length;
  player.events([{ type: 'bump', power: 1, thrown: [1] }], { eaten: 1, of: 5 });
  player.star(0, 0.4);
  assert.equal(ctx.made.length, quiet);
  assert.deepEqual(player.state().heard, ['eat']);
});

test('a star sounds after its wait, each star its own note', () => {
  const { ctx, player, run } = start({ music: false, sounds: true });
  run(1);
  const made = ctx.made.length;
  [0.38, 0.76, 1.14].forEach((wait, star) => player.star(star, wait));
  const notes = ctx.made.slice(made).filter((node) => node.kind === 'oscillator');
  const starts = [...new Set(notes.map((node) => Math.round((node.startedAt - ctx.currentTime) * 100) / 100))];
  assert.deepEqual(starts, [0.39, 0.77, 1.15]);
  const pitches = [0.39, 0.77, 1.15].map((at) => Math.min(...notes.filter((node) => Math.abs(node.startedAt - ctx.currentTime - at) < 0.01).map((node) => node.frequency.events[0].value)));
  assert.ok(pitches[0] < pitches[1] && pitches[1] < pitches[2]);
  assert.deepEqual(player.state().heard, ['star0', 'star1', 'star2']);
});

test('from the map to a level: the tune of the level begins on the next beat while the map fades, without a gap', () => {
  const { ctx, player, run } = start({ music: true, sounds: true }, map, mapArrangement(1));
  run(2);
  const switchAt = player.state().nextBeatAt;
  player.ask(meadow, BASE);
  assert.equal(player.state().tune, 'Where To, Dollop?', 'the beat that plays is the map\'s');
  run(1);
  assert.equal(player.state().tune, 'Dew Rolling');
  const fades = ctx.made.filter((node) => node.kind === 'gain' && node.gain.events.some((event) => event.kind === 'linearRampToValueAtTime' && event.value === 0 && event.time > switchAt));
  assert.equal(fades.length, 1, 'one deck fades');
  assert.ok(Math.abs(fades[0].gain.events[0].time - switchAt) < 1e-9, 'from the beat on');
  assert.ok(notesBetween(ctx, switchAt, switchAt + 0.01).length > 0, 'and the new tune sounds on that very beat');
});

test('a level of the same region keeps its tune going: it is not begun again', () => {
  const { player, run } = start();
  run(3.3);
  const before = player.state();
  player.ask(meadow, BASE);
  run(1 / 60);
  const after = player.state();
  assert.ok(after.beats - before.beats <= 1);
  assert.ok(before.bar > 1 && after.bar >= before.bar, 'still in the middle of the loop');
});

test('a lost blob muffles the music from a beat on, and it clears on a later beat', () => {
  const { ctx, player, run } = start();
  const filter = ctx.made.find((node) => node.kind === 'filter' && node.type === 'lowpass' && node.frequency.value > 10000);
  run(1);
  const at = player.state().nextBeatAt;
  player.ask(meadow, arrangementOf({ ...REST, lost: true }));
  run(1);
  assert.equal(filter.frequency.events.length, 1);
  assert.ok(Math.abs(filter.frequency.events[0].time - at) < 1e-9 && filter.frequency.events[0].value < 1000);
  player.ask(meadow, BASE);
  run(1);
  assert.equal(filter.frequency.events.length, 2);
  assert.ok(filter.frequency.events[1].value > 10000);
});

test('a page that stood still for a long while goes on from now: it does not play what it missed in a heap', () => {
  const { ctx, player } = start();
  player.pump();
  ctx.pass(30);
  player.pump();
  const heap = notesBetween(ctx, 0.5, 30);
  assert.equal(heap.length, 0);
  assert.ok(player.state().nextBeatAt > 30);
  assert.ok(player.state().beats <= 3);
});
