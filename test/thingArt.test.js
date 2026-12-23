import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { makeWorld } from '../src/rules/world.js';
import { PALETTE } from '../src/view/palette.js';
import { drawView } from '../src/view/renderer.js';
import { drawThings, makeThingArt, updateThingArt } from '../src/view/thingArt.js';
import { flatWith, hold, worldWith, worldWithBlobInAir } from './helpers/drive.js';
import { countCalls, fakeContext } from './helpers/fakePage.js';
import { watched } from './helpers/watch.js';

const ALL = flatWith([
  { kind: 'puffball', x: 12, width: 2.4 },
  { kind: 'wind', x: 20, width: 3, height: 5, blow: [0, 18] },
  { kind: 'thorns', x: 30, width: 2 },
  { kind: 'gate', x: 44, height: 3, plate: 40, needs: 3 },
]);

function draw(things, art = makeThingArt(things), time = 0) {
  const ctx = fakeContext();
  drawThings(ctx, things, art, time);
  return ctx;
}

const only = (world, kind) => world.things.filter((thing) => thing.kind === kind);

const callsOf = (ctx, name) => ctx.calls.filter((call) => call.name === name);

test('every kind of thing is drawn, in its own colours, and the canvas is left as it was', () => {
  const { things } = makeWorld(ALL);
  const ctx = draw(things);
  assert.equal(countCalls(ctx, 'save'), countCalls(ctx, 'restore'));
  for (const role of ['puff', 'puffSpot', 'wind', 'thorn', 'thornTip', 'gate', 'flag']) {
    assert.ok(ctx.colours.includes(PALETTE[role]), role);
  }
});

test('a thing reads as what it is: no two kinds share a body colour, and none is the colour of the ground', () => {
  const bodies = [PALETTE.puff, PALETTE.thorn, PALETTE.gate, PALETTE.wind];
  assert.equal(new Set(bodies).size, 4);
  for (const colour of bodies) assert.ok(![PALETTE.grass, PALETTE.soil, PALETTE.blob].includes(colour));
});

test('a puffball is pressed flat under a blob and wider for it, then springs back with a wobble', () => {
  const world = worldWithBlobInAir(ALL, 12, 3);
  const things = only(world, 'puffball');
  const art = makeThingArt(things);
  const squashOf = () => callsOf(draw(things, art), 'scale')[0].args;
  assert.deepEqual(squashOf(), [1, 1]);
  let flattest = 1;
  let widest = 1;
  for (let frame = 0; frame < 60; frame++) {
    hold(world, 'none', 1 / 60);
    updateThingArt(art, things, 1 / 60);
    flattest = Math.min(flattest, squashOf()[1]);
    widest = Math.max(widest, squashOf()[0]);
  }
  assert.ok(flattest < 0.8 && widest > 1.08, `squashed to ${flattest.toFixed(2)}, spread to ${widest.toFixed(2)}`);
  const seen = [];
  for (let frame = 0; frame < 40; frame++) {
    things[0].press = 0;
    updateThingArt(art, things, 1 / 60);
    seen.push(art[0].press);
  }
  assert.ok(Math.min(...seen) < -0.005, 'it swings past its rest shape');
  assert.ok(Math.abs(seen.at(-1)) < 0.02, 'and settles');
});

test('wind is drawn as moving air: streaks and seeds that travel the way it blows', () => {
  const things = only(makeWorld(ALL), 'wind');
  const turned = callsOf(draw(things), 'rotate')[0].args[0];
  assert.ok(Math.abs(turned - Math.PI / 2) < 1e-9, 'an updraft is drawn pointing up');
  const headsAt = (time) => callsOf(draw(things, makeThingArt(things), time), 'moveTo').map((call) => call.args[0]);
  const a = headsAt(1);
  const b = headsAt(1.05);
  assert.ok(a.length >= 8);
  const forward = a.filter((x, i) => b[i] > x).length;
  assert.ok(forward >= a.length - 2, 'between two pictures nearly every streak has moved on');
});

test('thorns stand up from the ground and hang down from a roof', () => {
  const standing = only(makeWorld(ALL), 'thorns');
  assert.equal(countCalls(draw(standing), 'scale'), 0);
  const hanging = only(makeWorld(flatWith([{ kind: 'thorns', x: 30, width: 2, above: 1.3, hang: true }])), 'thorns');
  assert.deepEqual(callsOf(draw(hanging), 'scale')[0].args, [1, -1]);
  assert.ok(countCalls(draw(standing), 'fill') >= 2 * 8, 'a row of dark blades with pale points');
});

test('a gate and its plate carry the same pips, as many as the plate asks for, lit by the weight on it', () => {
  const litOf = (world) => {
    const ctx = draw(only(world, 'gate'));
    return { pips: countCalls(ctx, 'arc'), ctx };
  };
  assert.equal(litOf(makeWorld(ALL)).pips, 6, 'three on the plate, three on the gate');
  const colours = (world) => {
    const { ctx } = litOf(world);
    const flagFills = ctx.colours.filter((colour) => colour === PALETTE.flag).length;
    return flagFills;
  };
  const empty = colours(makeWorld(ALL));
  const two = colours(worldWith(ALL, [[40, 2]]));
  assert.equal(two - empty, 4, 'two pips lit on each');
});

test('a gate that has sunk away is no longer drawn; its plate stays down', () => {
  const world = worldWith(ALL, [[40, 3]]);
  hold(world, 'none', 1);
  const things = only(world, 'gate');
  assert.equal(things[0].open, 1);
  const ctx = draw(things);
  assert.equal(countCalls(ctx, 'arc'), 3, 'only the plate and its pips');
  assert.equal(countCalls(ctx, 'clip'), 0);
});

test('the things of a level are drawn with it, and each of their events is answered', () => {
  const level = LEVELS[2];
  const { world, view, seen } = watched(level, 4, (w, types) => types.includes('bounce'));
  assert.ok(seen.includes('bounce'));
  assert.ok(view.effects.particles.filter((p) => p.kind === 'bit').length >= 4, 'spores fly off the puffball');
  assert.equal(view.props.length, level.things.length);
  const ctx = fakeContext();
  drawView(ctx, view, world);
  assert.ok(ctx.colours.includes(PALETTE.puff));
});
