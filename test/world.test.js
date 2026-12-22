import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { BUMP_SPEED, DT, FLAG_REACH, GRAVITY, MAX_TILT, STEP_HZ } from '../src/rules/constants.js';
import level2 from '../src/levels/level2.js';
import { makeLevel } from '../src/rules/levels.js';
import { isGrounded } from '../src/rules/softbody.js';
import { HOLDS, inputAt, inputOf } from '../src/rules/walkthrough.js';
import { distanceToFlag, gravityOf, IDLE, leftOf, makeWorld, stepWorld, timeOf } from '../src/rules/world.js';
import {
  BARE_1, centreOf, hold, LEVEL_1, LEVEL_2, levelOf, moveTo, restedWorld, sizeOf, speedOf, velocityOf, worldWith, worldWithBlobAt,
} from './helpers/drive.js';

const DEGREES = Math.PI / 180;

describe('the numbers of the brief', () => {
  test('gravity is 10 m/s², the tilt goes to 30°, the bump throws at 7 m/s, the flag reaches 1 m', () => {
    assert.equal(GRAVITY, 10);
    assert.ok(Math.abs(MAX_TILT - 30 * DEGREES) < 1e-12);
    assert.equal(BUMP_SPEED, 7);
    assert.equal(FLAG_REACH, 1);
  });

  test('the blob starts resting on the ground at x = 3', () => {
    const world = makeWorld(BARE_1);
    assert.equal(centreOf(world.blobs[0]).x.toFixed(9), '3.000000000');
    assert.ok(Math.abs(Math.min(...world.blobs[0].y.subarray(0, world.blobs[0].n)) - 2) < 1e-9, 'its lowest point is on the ground');
    assert.ok(isGrounded(world.blobs[0]));
    assert.ok(speedOf(world.blobs[0]) < 1e-4, 'it is at rest from the first step');
    assert.equal(world.steps, 0);
    const before = centreOf(world.blobs[0]);
    hold(world, 'none', 2);
    assert.ok(Math.abs(centreOf(world.blobs[0]).x - 3) < 1e-6, 'and it stays there');
    assert.ok(Math.abs(centreOf(world.blobs[0]).y - before.y) < 1e-4);
  });
});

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

describe('a soft blob', () => {
  test('sitting on a slope it flattens against the slope', () => {
    const world = worldWithBlobAt(11, 1.9);
    const blob = world.blobs[0];
    hold(world, 'left', 0.3); // lean the world so the blob sits still on the slope for a moment
    const length = Math.hypot(6, 1.5);
    assert.ok(isGrounded(blob));
    assert.ok(Math.abs(blob.nx - 1.5 / length) < 0.02 && Math.abs(blob.ny - 6 / length) < 0.02, 'the slope pushes along its normal');
    let touching = 0;
    for (let i = 0; i < blob.n; i++) {
      if (Math.abs(blob.y[i] - (2 - (blob.x[i] - 8) / 4)) < 1e-6) touching++;
    }
    assert.ok(touching >= 2, `${touching} points lie along the slope`);
  });

  test('leaning on the ledge wall at full tilt it flattens against wall and floor', () => {
    const world = worldWithBlobAt(29.3, 2.6);
    hold(world, 'right', 3);
    const blob = world.blobs[0];
    const onWall = Array.from(blob.x.subarray(0, blob.n)).filter((x) => Math.abs(x - 30) < 1e-6).length;
    const onFloor = Array.from(blob.y.subarray(0, blob.n)).filter((y) => Math.abs(y - 2) < 1e-6).length;
    assert.ok(onWall >= 2, `${onWall} points on the wall`);
    assert.ok(onFloor >= 2, `${onFloor} points on the floor`);
    assert.ok(sizeOf(blob).width < 1, 'squeezed between the pull and the wall');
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

describe('the ledge', () => {
  const overTheLedge = (world) => centreOf(world.blobs[0]).x > 30;

  // Holds a side for a while and reports how high the blob's centre got near the ledge.
  function highestNearLedge(world, what, seconds) {
    let highest = 0;
    for (let i = 0; i < seconds * STEP_HZ; i++) {
      stepWorld(world, HOLDS[what]);
      const c = centreOf(world.blobs[0]);
      if (c.x > 28) highest = Math.max(highest, c.y);
    }
    return highest;
  }

  test('a blob resting at its foot does not get over it by tilting alone', () => {
    const world = worldWithBlobAt(29.4, 2.6);
    hold(world, 'right', 10);
    assert.ok(!overTheLedge(world), `x ${centreOf(world.blobs[0]).x}`);
    assert.ok(centreOf(world.blobs[0]).y < 2.8);
  });

  test('not with a run-up from the far wall either, nor by rocking the world', () => {
    const plans = [
      [['left', 8], ['right', 14]],
      [['left', 3], ['right', 3], ['left', 3], ['right', 6]],
      [['left', 1.2], ['right', 1.2], ['left', 1.2], ['right', 1.2], ['left', 1.2], ['right', 5]],
      [['left', 5], ['right', 4.5], ['none', 0.4], ['right', 6]],
    ];
    for (const plan of plans) {
      const world = worldWithBlobAt(29.4, 2.6);
      const highest = Math.max(...plan.map(([what, seconds]) => highestNearLedge(world, what, seconds)));
      assert.ok(!overTheLedge(world), `plan ${JSON.stringify(plan)} got to x ${centreOf(world.blobs[0]).x}`);
      assert.ok(highest < 3.2, `centre rose to ${highest}`);
    }
  });

  test('it takes a bump: charged at the foot of the ledge and let go with the right side held', () => {
    const world = worldWithBlobAt(29.4, 2.6);
    hold(world, 'right', 1);
    hold(world, 'both', 0.5);
    hold(world, 'right', 2.5);
    assert.ok(overTheLedge(world), `x ${centreOf(world.blobs[0]).x}`);
    assert.ok(centreOf(world.blobs[0]).y > 3.4, 'it is up on the shelf');
    assert.equal(world.bumps, 1);
  });

  test('a weak bump is not enough', () => {
    const world = worldWithBlobAt(29.4, 2.6);
    hold(world, 'right', 1);
    hold(world, 'both', 0.2);
    hold(world, 'right', 2.5);
    assert.ok(!overTheLedge(world));
  });
});

describe('the flag', () => {
  test('it stands on the ground at x = 47', () => {
    assert.deepEqual(BARE_1.flag, { x: 47, y: 1.7 });
  });

  test('the level is finished when the blob comes within 1 m of it, and the time is kept', () => {
    const world = worldWithBlobAt(44.5, 2.3);
    assert.equal(world.finished, false);
    assert.ok(distanceToFlag(world.level, world.blobs[0]) > 1);
    const events = [];
    while (!world.finished && world.steps < 20 * STEP_HZ) {
      events.push(...hold(world, 'right', DT));
    }
    assert.ok(world.finished);
    const home = events.find((e) => e.type === 'home');
    assert.ok(Math.abs(home.x - 46) < 0.05, 'a blob on the ground is home 1 m before the pole');
    assert.equal(world.blobs.length, 0, 'it has left the level');
    assert.equal(world.arrived, 1);
    const finish = events.find((e) => e.type === 'finish');
    assert.equal(finish.time, timeOf(world));
    assert.ok(finish.time > 0.5 && finish.time < 5);
  });

  test('the clock starts with the first touch of the world and stops at the flag', () => {
    const world = makeWorld(BARE_1);
    hold(world, 'none', 1);
    assert.equal(timeOf(world), 0);
    hold(world, 'right', 0.5);
    hold(world, 'none', 0.5);
    assert.ok(Math.abs(timeOf(world) - 1) < 1e-9);
    const done = worldWithBlobAt(45.8, 2.3);
    hold(done, 'right', 1.5);
    assert.ok(done.finished);
    const time = timeOf(done);
    hold(done, 'right', 1);
    assert.equal(timeOf(done), time);
  });

  test('after the flag the world goes level and takes no more input', () => {
    const world = worldWithBlobAt(45.8, 2.3);
    hold(world, 'right', 1.5);
    assert.ok(world.finished);
    hold(world, 'both', 1);
    const events = hold(world, 'left', 1);
    assert.equal(world.tilt, 0);
    assert.equal(world.charge, 0);
    assert.equal(world.bumps, 0);
    assert.deepEqual(events.filter((e) => e.type !== 'land'), []);
  });

  test('flying high over the pole does not count as reaching the flag', () => {
    const world = worldWithBlobAt(47, 2.3);
    assert.equal(world.arrived, 1, 'set down at the pole, the blob is home');
    const far = makeWorld(BARE_1);
    for (let i = 0; i <= far.blobs[0].n; i++) {
      far.blobs[0].x[i] += 44;
      far.blobs[0].y[i] += 4.5;
    }
    assert.ok(distanceToFlag(far.level, far.blobs[0]) > 1, `${distanceToFlag(far.level, far.blobs[0])} m from the pole top`);
  });
});

describe('the same speed on every machine', () => {
  test('the world advances only in fixed steps of 1/240 s', () => {
    assert.equal(DT, 1 / 240);
    const world = makeWorld(BARE_1);
    hold(world, 'right', 1);
    assert.equal(world.steps, 240);
    assert.equal(timeOf(world), 1);
  });

  test('the same inputs give the same run, bit for bit', () => {
    const run = () => {
      const world = makeWorld(BARE_1);
      hold(world, 'right', 3);
      hold(world, 'both', 0.3);
      hold(world, 'left', 2);
      return [Array.from(world.blobs[0].x), Array.from(world.blobs[0].vy), world.tilt, world.bumps];
    };
    assert.deepEqual(run(), run());
  });
});

/* ---------- grow, split, gather ---------- */

const FLAT_GROUND = [[[0, 10], [0, 0], [40, 0], [40, 10]]];
const FLAT = levelOf({ ground: FLAT_GROUND, start: 5, flag: 39 });
const xs = (world) => world.blobs.map((blob) => centreOf(blob).x).sort((a, b) => a - b);
const sizes = (world) => world.blobs.map((blob) => blob.size).sort();

describe('eating', () => {
  test('a blob that touches a berry eats it and is one bigger: about √2 m across', () => {
    const world = makeWorld(LEVEL_1);
    const events = hold(world, 'right', 3.6);
    const eat = events.find((e) => e.type === 'eat');
    assert.deepEqual([eat.x, eat.size], [11, 2]);
    assert.equal(world.eaten, 1);
    assert.equal(world.berries[0].eaten, true);
    assert.equal(world.blobs[0].size, 2);
    assert.equal(leftOf(world), 2);
    const world2 = worldWith(FLAT, [[10, 2]]);
    const { width } = sizeOf(world2.blobs[0]);
    assert.ok(Math.abs(width - Math.SQRT2) < 0.2, `a blob of two is ${width.toFixed(2)} m across`);
  });

  test('a berry is eaten once, and a blob that misses it does not grow', () => {
    const world = makeWorld(levelOf({ ground: FLAT_GROUND, start: 5, flag: 39, berries: [[8, 0.5], [12, 6]] }));
    hold(world, 'right', 5);
    assert.equal(world.eaten, 1, 'the one in its way, not the one high above');
    assert.equal(world.blobs[0].size, 2);
    assert.deepEqual(world.berries.map((berry) => berry.eaten), [true, false]);
  });

  test('a bigger blob is still soft, still rolls with the tilt and is still thrown by a bump', () => {
    const world = worldWith(FLAT, [[10, 4]]);
    const blob = world.blobs[0];
    const rest = sizeOf(blob);
    assert.ok(rest.width > rest.height + 0.05, 'it flattens under its own weight');
    hold(world, 'right', 1.5);
    assert.ok(velocityOf(blob).x > 1.5, 'it rolls');
    hold(world, 'none', 3);
    hold(world, 'both', 0.5);
    hold(world, 'none', DT);
    assert.ok(Math.abs(velocityOf(blob).y - BUMP_SPEED) < 0.15, 'thrown at 7 m/s like a single');
    const landing = hold(world, 'none', 3).find((e) => e.type === 'land');
    assert.ok(landing.speed > 4);
    assert.ok(Math.abs(sizeOf(blob).width - 2) < 0.3, 'and it is about 2 m across again');
  });
});

describe('split', () => {
  test('one press bursts every blob into as many singles as its size', () => {
    const world = worldWith(FLAT, [[8, 3], [20, 2], [30, 1]]);
    const events = hold(world, 'none', DT, { split: true });
    assert.deepEqual(events.filter((e) => e.type === 'split').map((e) => e.size), [3, 2]);
    assert.equal(world.blobs.length, 6);
    assert.ok(world.blobs.every((blob) => blob.size === 1));
    assert.equal(leftOf(world), 6, 'nothing is lost or made by splitting');
    assert.equal(hold(world, 'none', 1, { split: true }).filter((e) => e.type === 'split').length, 0, 'holding the key does not split again');
  });

  test('the singles push apart and come to rest side by side, none inside another', () => {
    const world = worldWith(FLAT, [[10, 5]]);
    hold(world, 'none', DT, { split: true });
    hold(world, 'none', 5);
    const at = xs(world);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 0.85, `singles ${(at[i] - at[i - 1]).toFixed(2)} m apart`);
    for (const blob of world.blobs) assert.ok(Math.abs(sizeOf(blob).width - 1) < 0.15, 'each is 1 m across');
  });

  test('each single rolls on its own under the same tilt', () => {
    const world = worldWith(FLAT, [[10, 3]]);
    hold(world, 'none', DT, { split: true });
    hold(world, 'none', 3);
    hold(world, 'right', 1.5);
    assert.ok(world.blobs.every((blob) => velocityOf(blob).x > 1.5));
    assert.ok(world.blobs.every((blob) => blob.id > 0) && new Set(world.blobs.map((blob) => blob.id)).size === 3);
  });
});

describe('gather', () => {
  test('singles that touch while gather is held join into one blob, and the sizes add up', () => {
    const world = worldWith(FLAT, [[2, 1], [4, 1], [7, 2]]);
    hold(world, 'left', 5);
    assert.equal(world.blobs.length, 3, 'touching without gather, they stay three');
    const events = hold(world, 'left', 1, { gather: true });
    assert.deepEqual(sizes(world), [4]);
    assert.deepEqual(events.filter((e) => e.type === 'join').map((e) => e.size).at(-1), 4);
    assert.equal(leftOf(world), 4);
  });

  test('singles that are apart stay apart until the tilt brings them together', () => {
    const world = worldWith(FLAT, [[10, 1], [14, 1]]);
    hold(world, 'none', 2, { gather: true });
    assert.equal(world.blobs.length, 2);
    hold(world, 'left', 6, { gather: true });
    assert.deepEqual(sizes(world), [2]);
  });

  test('when gather is let go nothing more joins', () => {
    const world = worldWith(FLAT, [[10, 1], [14, 1]]);
    hold(world, 'none', 1, { gather: true });
    hold(world, 'left', 6);
    assert.equal(world.blobs.length, 2, 'side by side at the wall, still two');
    assert.ok(xs(world)[1] - xs(world)[0] < 1.2);
  });
});

describe('the squeeze', () => {
  // Level 2: two berries under the arch make a blob of three; the squeeze starts at x = 15.
  const atTheSqueeze = () => {
    const world = makeWorld(LEVEL_2);
    hold(world, 'right', 5);
    return world;
  };

  test('a blob of size 3 does not fit, however hard the world is tilted', () => {
    const plans = [
      [['right', 12]],
      [['left', 2], ['right', 8]],
      [['left', 5], ['right', 10]],
      [['left', 1], ['right', 1], ['left', 1], ['right', 1], ['left', 1], ['right', 6]],
      [['both', 0.5], ['right', 4], ['both', 0.5], ['right', 4]],
      [['left', 5], ['right', 2.5], ['both', 0.5], ['right', 6]],
    ];
    for (const plan of plans) {
      const world = atTheSqueeze();
      assert.deepEqual(sizes(world), [3]);
      let furthest = 0;
      for (const [what, seconds] of plan) {
        for (let i = 0; i < seconds * STEP_HZ; i++) {
          stepWorld(world, inputOf({ hold: what }));
          furthest = Math.max(furthest, centreOf(world.blobs[0]).x);
        }
      }
      assert.ok(furthest < 15.6, `plan ${JSON.stringify(plan)} got the blob to x ${furthest.toFixed(2)}`);
    }
  });

  test('singles roll through it', () => {
    const world = atTheSqueeze();
    hold(world, 'right', DT, { split: true });
    hold(world, 'right', 3.2);
    assert.equal(world.blobs.length, 3);
    assert.ok(xs(world)[0] > 20, `the last single is at x ${xs(world)[0].toFixed(1)}, past the squeeze`);
  });

  test('a blob of size 4 or 6 does not fit either', () => {
    for (const size of [4, 6]) {
      const world = worldWith(levelOf({ ground: FLAT_GROUND, rocks: [[[20, 1.3], [26, 1.3], [26, 9], [20, 9]]], start: 5, flag: 39 }), [[8, size]]);
      hold(world, 'right', 10);
      assert.ok(centreOf(world.blobs[0]).x < 20.2);
    }
  });
});

describe('lost', () => {
  test('a blob that falls 10 m below the lowest ground is lost, and the count of those left goes down', () => {
    const world = worldWith(LEVEL_2, [[33, 2], [40, 1]]);
    moveTo(world.blobs[1], 45, 3);
    const events = hold(world, 'none', 2.5);
    assert.deepEqual(events.filter((e) => e.type === 'lost').map((e) => e.size), [1]);
    assert.equal(leftOf(world), 2);
    assert.equal(world.blobs.length, 1);
    assert.equal(hold(world, 'none', 3).some((e) => e.type === 'startover'), false, 'one is left: the level goes on');
  });

  test('when the last one is lost the level starts over', () => {
    const world = makeWorld(LEVEL_2);
    hold(world, 'right', 2);
    moveTo(world.blobs[0], 45, 3);
    const kinds = hold(world, 'none', 4.5).map((e) => e.type);
    assert.ok(kinds.includes('lost'));
    assert.ok(kinds.indexOf('startover') > kinds.indexOf('lost'));
    assert.equal(world.finished, false);
    assert.ok(world.steps < 2.5 * STEP_HZ, 'the steps are counted from the new start');
    assert.ok(Math.abs(centreOf(world.blobs[0]).x - 3) < 0.01, 'the blob is back at the start');
    assert.equal(timeOf(world), 0);
    assert.equal(world.eaten, 0);
  });

  test('between the loss and the new start the level stands empty: none are left', () => {
    const world = makeWorld(LEVEL_2);
    moveTo(world.blobs[0], 45, 3);
    while (world.blobs.length) hold(world, 'none', DT);
    assert.equal(leftOf(world), 0);
    hold(world, 'none', 0.5);
    assert.equal(world.blobs.length, 0, 'for a moment');
  });
});

describe('home', () => {
  test('a blob that comes within 1 m of the flag leaves the level and is counted by its size', () => {
    const world = worldWith(FLAT, [[30, 3], [20, 1]]);
    const events = hold(world, 'right', 4.5);
    const home = events.filter((e) => e.type === 'home');
    assert.equal(home[0].size, 3);
    assert.ok(home[0].x > 37.9 && home[0].x < 38.1);
    assert.ok(world.arrived >= 3);
  });

  test('the level is finished when no blob is left, and the result is how many arrived', () => {
    const world = worldWith(FLAT, [[30, 3], [20, 1]]);
    world.started = true;
    let finishedAt = 0;
    for (let i = 0; i < 12 * STEP_HZ && !world.finished; i++) {
      stepWorld(world, inputOf({ hold: 'right' }));
      if (world.arrived === 3 && world.blobs.length === 1) assert.equal(world.finished, false, 'one is still on its way');
      finishedAt = world.steps;
    }
    assert.equal(world.finished, true);
    assert.equal(world.arrived, 4);
    assert.equal(world.clockSteps, finishedAt, 'the clock stops when the last one is home');
    hold(world, 'left', 1);
    assert.equal(world.clockSteps, finishedAt);
  });

  test('if some were lost the level still finishes with those that came home', () => {
    const world = worldWith(LEVEL_2, [[54, 2], [40, 1]]);
    moveTo(world.blobs[1], 45, 3);
    const events = hold(world, 'right', 6);
    assert.deepEqual(events.filter((e) => e.type === 'lost').length, 1);
    assert.equal(world.finished, true);
    assert.equal(world.arrived, 2);
    assert.equal(events.some((e) => e.type === 'startover'), false);
  });
});

describe('level 2 asks for all of it', () => {
  const without = (drop) => makeLevel({ ...level2, walkthrough: level2.walkthrough.filter((entry) => !drop(entry)) }, 2);
  const played = (level, seconds) => {
    const world = makeWorld(level);
    const events = [];
    for (let i = 0; i < seconds * STEP_HZ && !world.finished; i++) {
      stepWorld(world, inputAt(level.walkthrough, world.steps));
      events.push(...world.events.filter((e) => e.type !== 'land'));
    }
    return { world, events };
  };

  test('the berries under the arches cannot be jumped over: every one is eaten on the way', () => {
    let passed = 0;
    for (let run = 1.5; run < 2.7; run += 0.15) {
      const world = makeWorld(LEVEL_2);
      hold(world, 'right', run);
      hold(world, 'both', 0.5);
      hold(world, 'right', 3);
      assert.equal(world.bumps, 1);
      const through = centreOf(world.blobs[0]).x > 11;
      passed += Number(through);
      assert.ok(!through || world.eaten >= 1, `a bump after ${run.toFixed(2)} s cleared the first berry`);
    }
    assert.ok(passed >= 4, 'most of those runs did go on under the arch');
  });

  test('without the split nothing gets past the squeeze', () => {
    const { world } = played(without((entry) => entry.split), 30);
    assert.equal(world.finished, false);
    assert.ok(Math.max(...xs(world)) < 15.6);
  });

  test('without the bump the wall after the basin stops them, gathered or not', () => {
    const noBumps = { ...level2, walkthrough: level2.walkthrough.filter((entry) => entry.hold !== 'both') };
    for (const data of [noBumps, { ...noBumps, walkthrough: noBumps.walkthrough.filter((entry) => !entry.gather) }]) {
      const level = makeLevel(data, 2);
      const world = makeWorld(level);
      let furthest = 0;
      const plan = [...level.walkthrough, { step: 5000, hold: 'left' }, { step: 5800, hold: 'right' }, { step: 7500, hold: 'left' }, { step: 7700, hold: 'right' }];
      for (let i = 0; i < 40 * STEP_HZ; i++) {
        stepWorld(world, inputAt(plan, world.steps));
        furthest = Math.max(furthest, ...xs(world));
      }
      assert.equal(world.bumps, 0);
      assert.ok(furthest < 36, `tilting alone got a blob to x ${furthest.toFixed(2)}`);
    }
  });

  test('without the jump the pit takes the blob, and the level starts over', () => {
    const { events } = played(without((entry) => entry.step === 4220), 24);
    const kinds = events.map((e) => e.type);
    assert.ok(kinds.includes('lost'));
    assert.ok(kinds.indexOf('startover') > kinds.indexOf('lost'));
  });

  test('its walkthrough does all of it, in order: eat, split, squeeze, eat, gather, bump, bump, home', () => {
    const { world, events } = played(LEVEL_2, 30);
    assert.equal(world.finished, true);
    const kinds = events.map((e) => e.type);
    const order = ['eat', 'eat', 'split', 'eat', 'eat', 'eat', 'join', 'join', 'bump', 'bump', 'home', 'finish'];
    assert.deepEqual(kinds, order);
    assert.deepEqual(events.filter((e) => e.type === 'home').map((e) => e.size), [6]);
  });
});
