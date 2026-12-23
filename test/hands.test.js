import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { BUMP_SPEED, DT, MAX_TILT, STEP_HZ } from '../src/rules/constants.js';
import { isGrounded } from '../src/rules/softbody.js';
import { HOLDS } from '../src/rules/walkthrough.js';
import { gravityOf, IDLE, makeWorld, stepWorld } from '../src/rules/world.js';
import { BARE_1, centreOf, hold, restedWorld, speedOf, velocityOf, worldWithBlobAt } from './helpers/drive.js';
import { DEGREES } from './helpers/flat.js';

describe('the world does the moving', () => {
  test('a held side swings the world to full tilt in half a second, and no further', () => {
    const world = makeWorld(BARE_1);
    hold(world, 'right', 0.25);
    assert.ok(Math.abs(world.tilt - 15 * DEGREES) < 1e-9, 'halfway there after a quarter second');
    hold(world, 'right', 0.25);
    assert.ok(Math.abs(world.tilt - 30 * DEGREES) < 1e-9);
    hold(world, 'right', 1);
    assert.ok(Math.abs(world.tilt - 30 * DEGREES) < 1e-9);
  });

  test('tilt left is the mirror image', () => {
    const world = makeWorld(BARE_1);
    hold(world, 'left', 0.5);
    assert.ok(Math.abs(world.tilt + 30 * DEGREES) < 1e-9);
  });

  test('a released side lets the world swing back level just as fast', () => {
    const world = makeWorld(BARE_1);
    hold(world, 'right', 0.5);
    hold(world, 'none', 0.25);
    assert.ok(Math.abs(world.tilt - 15 * DEGREES) < 1e-9);
    hold(world, 'none', 0.25);
    assert.ok(Math.abs(world.tilt) < 1e-9);
    hold(world, 'none', 1);
    assert.equal(world.tilt, 0);
  });

  test('gravity leans with the world: at full tilt it pulls 30° away from the level\'s own down', () => {
    const world = makeWorld(BARE_1);
    assert.deepEqual(gravityOf(world), { x: 0, y: -10 });
    hold(world, 'right', 0.5);
    const g = gravityOf(world);
    assert.ok(Math.abs(Math.hypot(g.x, g.y) - 10) < 1e-9, 'it stays 10 m/s²');
    assert.ok(Math.abs(Math.atan2(g.x, -g.y) - 30 * DEGREES) < 1e-9, 'leaning to the right, the low side');
    hold(world, 'left', 1);
    assert.ok(Math.abs(Math.atan2(gravityOf(world).x, -gravityOf(world).y) + 30 * DEGREES) < 1e-9);
  });

  test('with the right side down the blob rolls right, gathering speed', () => {
    const world = restedWorld();
    hold(world, 'right', 1);
    const early = velocityOf(world.blobs[0]).x;
    hold(world, 'right', 1);
    const later = velocityOf(world.blobs[0]).x;
    assert.ok(early > 0.5, `after 1 s: ${early} m/s`);
    assert.ok(later > early + 0.5, `after 2 s: ${later} m/s`);
    assert.ok(centreOf(world.blobs[0]).x > 5);
  });

  test('with the left side down it rolls left, until the wall stops it', () => {
    const world = restedWorld();
    hold(world, 'left', 4);
    const c = centreOf(world.blobs[0]);
    assert.ok(c.x < 0.6 && c.x > 0.3, `x ${c.x}`);
    assert.ok(Math.min(...world.blobs[0].x.subarray(0, world.blobs[0].n)) >= -1e-9, 'no point is in the wall');
  });

  test('no key moves the blob itself: on a level world it gets no push at all', () => {
    const world = restedWorld();
    const before = centreOf(world.blobs[0]).x;
    for (let i = 0; i < 20; i++) {
      // Tapping a side for one step barely tilts the world; the blob has no motion of its own.
      stepWorld(world, i % 2 ? HOLDS.left : HOLDS.right);
    }
    assert.ok(Math.abs(centreOf(world.blobs[0]).x - before) < 1e-3);
    assert.deepEqual(Object.keys(IDLE), ['left', 'right', 'split', 'gather'], 'the only input there is: the two sides of the world, split and gather');
  });

  test('left alone on level ground it slows and comes to rest', () => {
    const world = restedWorld();
    hold(world, 'right', 1);
    assert.ok(velocityOf(world.blobs[0]).x > 1.5);
    hold(world, 'none', 6);
    assert.ok(centreOf(world.blobs[0]).x < 7, 'still on the flat between B and C');
    assert.equal(world.tilt, 0);
    assert.ok(speedOf(world.blobs[0]) < 1e-3, `speed ${speedOf(world.blobs[0])}`);
    const rest = centreOf(world.blobs[0]).x;
    hold(world, 'none', 1);
    assert.ok(Math.abs(centreOf(world.blobs[0]).x - rest) < 1e-4);
  });

  test('in the dip between D and E it stays in the dip', () => {
    const world = worldWithBlobAt(15, 1.1);
    hold(world, 'none', 5);
    const c = centreOf(world.blobs[0]);
    assert.ok(c.x > 14 && c.x < 20, `x ${c.x}`);
    assert.ok(speedOf(world.blobs[0]) < 1e-3);
  });

  test('rolled into the dip from the slope it settles inside the dip', () => {
    const world = worldWithBlobAt(10, 2.2); // on the slope C-D, world level
    hold(world, 'none', 12);
    const c = centreOf(world.blobs[0]);
    assert.ok(c.x > 13.5 && c.x < 20.5, `x ${c.x}`);
    assert.ok(speedOf(world.blobs[0]) < 1e-3);
  });
});

describe('the bump', () => {
  test('both sides held together charge it: full after half a second, and the world levels', () => {
    const world = restedWorld();
    hold(world, 'both', 0.25);
    assert.ok(Math.abs(world.charge - 0.5) < 1e-9);
    hold(world, 'both', 0.25);
    assert.ok(Math.abs(world.charge - 1) < 1e-9);
    hold(world, 'both', 1);
    assert.equal(world.charge, 1);
    assert.equal(world.tilt, 0);
    assert.equal(world.bumps, 0, 'nothing is thrown while the sides are held');
  });

  test('letting go throws a blob on the ground up at 7 m/s for a full charge', () => {
    const world = restedWorld();
    hold(world, 'both', 0.5);
    const events = hold(world, 'none', DT);
    assert.deepEqual(events, [{ type: 'bump', power: 1, thrown: [world.blobs[0].id] }]);
    const v = velocityOf(world.blobs[0]);
    assert.ok(Math.abs(v.y - BUMP_SPEED) < 0.1, `thrown up at ${v.y} m/s`);
    assert.ok(Math.abs(v.x) < 0.01);
    assert.equal(world.charge, 0);
    assert.equal(world.bumps, 1);
  });

  test('a full bump lifts the blob about v²/2g = 2.45 m, a little less for the air', () => {
    const world = restedWorld();
    const floor = centreOf(world.blobs[0]).y;
    hold(world, 'both', 0.5);
    let apex = 0;
    for (let i = 0; i < 2 * STEP_HZ; i++) {
      stepWorld(world, IDLE);
      apex = Math.max(apex, centreOf(world.blobs[0]).y - floor);
    }
    assert.ok(apex > 1.9 && apex < 2.5, `apex ${apex}`);
  });

  test('the longer the hold the higher the throw, up to half a second', () => {
    const riseAfter = (seconds) => {
      const world = restedWorld();
      const floor = centreOf(world.blobs[0]).y;
      hold(world, 'both', seconds);
      let apex = 0;
      for (let i = 0; i < 2 * STEP_HZ; i++) {
        stepWorld(world, IDLE);
        apex = Math.max(apex, centreOf(world.blobs[0]).y - floor);
      }
      return apex;
    };
    const rises = [0.1, 0.2, 0.35, 0.5].map(riseAfter);
    for (let i = 1; i < rises.length; i++) assert.ok(rises[i] > rises[i - 1] + 0.1, `rises ${rises}`);
    assert.ok(Math.abs(riseAfter(1.5) - rises[3]) < 0.01, 'holding longer than half a second adds nothing');
  });

  test('a blob already in the air is not thrown again', () => {
    const world = restedWorld();
    hold(world, 'both', 0.5);
    hold(world, 'none', 0.1);
    assert.equal(isGrounded(world.blobs[0]), false);
    hold(world, 'both', 0.2);
    const before = velocityOf(world.blobs[0]).y;
    const events = hold(world, 'none', DT);
    assert.deepEqual(events.map((e) => [e.type, e.thrown]), [['bump', []]]);
    assert.ok(velocityOf(world.blobs[0]).y < before, 'it only went on falling');
  });

  test('a brush of both sides shorter than a twentieth of a second is not a bump', () => {
    const world = restedWorld();
    hold(world, 'both', 0.04);
    const events = hold(world, 'none', 0.2);
    assert.deepEqual(events, []);
    assert.equal(world.bumps, 0);
    assert.equal(world.charge, 0);
  });

  test('letting go of one side is enough: the world bumps and leans to the side still held', () => {
    const world = restedWorld();
    hold(world, 'both', 0.5);
    const events = hold(world, 'right', 0.5);
    assert.equal(events[0].type, 'bump');
    assert.ok(Math.abs(world.tilt - MAX_TILT) < 1e-9);
    assert.ok(velocityOf(world.blobs[0]).x > 0.5, 'in the air the leaning gravity carries it to the right');
  });

  test('coming down again is a landing, and its speed is told', () => {
    const world = restedWorld();
    hold(world, 'both', 0.5);
    const events = hold(world, 'none', 2.5);
    const landing = events.find((e) => e.type === 'land');
    assert.ok(landing, 'the blob landed');
    assert.ok(landing.speed > 5 && landing.speed < 7, `landing at ${landing.speed} m/s`);
  });
});
