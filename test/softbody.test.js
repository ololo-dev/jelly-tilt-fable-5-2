import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeTerrain } from '../src/rules/terrain.js';
import {
  areaOf, BLOB, centreOf, coreOf, isGrounded, kick, makeBlob, radiusOf, resize, restAreaOf, restRadiusOf, stepBlob, velocityOf,
} from '../src/rules/softbody.js';
import { sizeOf } from './helpers/drive.js';

const DT = 1 / 240;
const floor = makeTerrain([[{ x: -50, y: 20 }, { x: -50, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 20 }]]);

function run(blob, seconds, gx = 0, gy = -10, terrain = floor) {
  for (let i = 0; i < seconds / DT; i++) stepBlob(blob, terrain, gx, gy, DT);
}

test('the blob is a ring of at least twelve points around a core', () => {
  const blob = makeBlob(0, 5);
  assert.ok(blob.n >= 12);
  assert.equal(blob.n, BLOB.points);
  assert.equal(blob.x.length, blob.n + 1);
  for (let i = 0; i < blob.n; i++) {
    assert.ok(Math.abs(Math.hypot(blob.x[i], blob.y[i] - 5) - 0.5) < 1e-12);
  }
  assert.deepEqual(coreOf(blob), { x: 0, y: 5 });
});

test('it is 1 m across and weighs what its area says', () => {
  const blob = makeBlob(0, 5);
  const size = sizeOf(blob);
  assert.ok(Math.abs(size.width - 1) < 1e-9);
  assert.ok(Math.abs(size.height - 1) < 1e-9);
  const mass = blob.mass.reduce((sum, m) => sum + m, 0);
  assert.ok(Math.abs(mass - 1) < 1e-9);
  assert.ok(Math.abs(blob.mass[blob.n] - BLOB.coreShare) < 1e-9);
});

test('free of gravity and ground it stays round and still: springs and pressure balance', () => {
  const blob = makeBlob(0, 5);
  run(blob, 1, 0, 0);
  const size = sizeOf(blob);
  assert.ok(Math.abs(size.width - 1) < 1e-6, `width ${size.width}`);
  assert.ok(Math.abs(size.height - 1) < 1e-6, `height ${size.height}`);
  assert.ok(Math.abs(areaOf(blob) / restAreaOf(blob) - 1) < 1e-6);
  assert.ok(Math.hypot(velocityOf(blob).x, velocityOf(blob).y) < 1e-9);
});

test('in free fall it falls at g, less only by the drag of the air', () => {
  const blob = makeBlob(0, 15);
  run(blob, 0.5);
  const v = velocityOf(blob);
  assert.ok(v.y < -4.5 && v.y > -5, `vy ${v.y}`);
  assert.ok(Math.abs(v.x) < 1e-9);
  assert.equal(isGrounded(blob), false);
});

test('resting on the ground it flattens: wider than tall, no point under the floor', () => {
  const blob = makeBlob(0, 0.5);
  run(blob, 2);
  const size = sizeOf(blob);
  assert.ok(size.width > 1.03, `width ${size.width}`);
  assert.ok(size.height < 0.93, `height ${size.height}`);
  assert.ok(isGrounded(blob));
  assert.ok(blob.contacts >= 2, 'several points of the ring lie on the floor');
  assert.ok(Math.min(...blob.y.subarray(0, blob.n)) >= -1e-9);
  assert.ok(Math.abs(blob.nx) < 1e-9 && Math.abs(blob.ny - 1) < 1e-9, 'the floor pushes straight up');
});

test('the softness is real: the ground moves single points, and the ring answers', () => {
  const blob = makeBlob(0, 0.5);
  run(blob, 2);
  const onFloor = [];
  for (let i = 0; i < blob.n; i++) if (blob.y[i] < 1e-6) onFloor.push(i);
  assert.ok(onFloor.length >= 2 && onFloor.length < blob.n / 2, `${onFloor.length} points on the floor`);
  // A flat bottom is not an ellipse: the floor points are level while the top is curved.
  const top = Math.max(...blob.y.subarray(0, blob.n));
  const shoulder = blob.y[(blob.n / 4 + 2) % blob.n];
  assert.ok(top - shoulder > 0.02);
});

test('landing squashes it hard, keeps most of its volume, and it springs back to round in the air', () => {
  const blob = makeBlob(0, 3.5);
  let flattest = Infinity;
  let widest = 0;
  let leastArea = Infinity;
  for (let i = 0; i < 2 / DT; i++) {
    stepBlob(blob, floor, 0, -10, DT);
    const size = sizeOf(blob);
    flattest = Math.min(flattest, size.height);
    widest = Math.max(widest, size.width);
    leastArea = Math.min(leastArea, areaOf(blob) / restAreaOf(blob));
  }
  assert.ok(flattest < 0.7, `flattest ${flattest}`);
  assert.ok(widest > 1.2, `widest ${widest}`);
  assert.ok(leastArea > 0.75, `least area ${leastArea}`);
  // Thrown clear of the ground it is round again within a moment.
  kick(blob, 0, 7);
  run(blob, 0.6);
  const size = sizeOf(blob);
  assert.equal(isGrounded(blob), false);
  assert.ok(Math.abs(size.width - 1) < 0.04, `width ${size.width}`);
  assert.ok(Math.abs(size.height - 1) < 0.04, `height ${size.height}`);
});

test('pressed against a wall by sideways gravity it flattens against the wall', () => {
  const blob = makeBlob(49.4, 0.5);
  run(blob, 3, 10, -1);
  const size = sizeOf(blob);
  assert.ok(size.width < 0.95, `width ${size.width}`);
  assert.ok(size.height > 1.02, `height ${size.height}`);
  assert.ok(Math.max(...blob.x.subarray(0, blob.n)) <= 50 + 1e-9);
});

test('on a slope it rolls down, turning as it goes', () => {
  const slope = makeTerrain([[{ x: 0, y: 30 }, { x: 0, y: 10 }, { x: 40, y: 0 }, { x: 40, y: 30 }]]);
  const blob = makeBlob(5, 10 - 5 / 4 + 0.52);
  const firstPointAngle = () => Math.atan2(blob.y[0] - centreOf(blob).y, blob.x[0] - centreOf(blob).x);
  const before = firstPointAngle();
  run(blob, 1.5, 0, -10, slope);
  assert.ok(centreOf(blob).x > 5.5, `x ${centreOf(blob).x}`);
  assert.ok(velocityOf(blob).x > 0.5);
  assert.ok(Math.abs(firstPointAngle() - before) > 0.5, 'the ring has turned: it rolls, it does not slide');
});

test('on level ground a rolling blob slows down and comes to rest', () => {
  const blob = makeBlob(0, 0.5);
  run(blob, 1);
  kick(blob, 3, 0);
  run(blob, 0.5);
  assert.ok(velocityOf(blob).x > 0.5, 'it is still rolling at first');
  run(blob, 8);
  assert.ok(Math.hypot(velocityOf(blob).x, velocityOf(blob).y) < 1e-3);
  assert.ok(centreOf(blob).x > 1);
});

test('the same steps give the same blob, bit for bit', () => {
  const a = makeBlob(0, 2);
  const b = makeBlob(0, 2);
  kick(a, 2, 0);
  kick(b, 2, 0);
  run(a, 3);
  run(b, 3);
  assert.deepEqual(Array.from(a.x), Array.from(b.x));
  assert.deepEqual(Array.from(a.vy), Array.from(b.vy));
});

test('the ring never turns inside out, even dropped from high up', () => {
  const blob = makeBlob(0, 12);
  let leastArea = Infinity;
  for (let i = 0; i < 3 / DT; i++) {
    stepBlob(blob, floor, 0, -10, DT);
    leastArea = Math.min(leastArea, areaOf(blob));
  }
  assert.ok(leastArea > 0.3 * restAreaOf(blob), `least area ${leastArea}`);
  for (const value of blob.x) assert.ok(Number.isFinite(value));
});

test('a blob of size n has n times the body of a single: about √n metres across', () => {
  assert.equal(radiusOf(1), 0.5);
  assert.equal(radiusOf(4), 1);
  for (const size of [1, 2, 3, 6]) {
    const blob = makeBlob(0, 5, size);
    assert.ok(Math.abs(areaOf(blob) / areaOf(makeBlob(0, 5)) - size) < 1e-9, 'n times the area');
    const total = blob.mass.reduce((sum, m) => sum + m, 0);
    assert.ok(Math.abs(total - size) < 1e-9, 'and n times the mass');
    run(blob, 1, 0, 0);
    assert.ok(Math.abs(sizeOf(blob).width - Math.sqrt(size)) < 0.03 * Math.sqrt(size));
  }
});

test('a grown blob is a scaled copy of a single: it sags by the same share of its width', () => {
  const sagOf = (size) => {
    const blob = makeBlob(0, radiusOf(size), size);
    run(blob, 4);
    return sizeOf(blob).height / (2 * radiusOf(size));
  };
  assert.ok(Math.abs(sagOf(1) - sagOf(4)) < 0.03, `${sagOf(1).toFixed(3)} against ${sagOf(4).toFixed(3)}`);
  assert.ok(sagOf(4) < 0.99, 'it does sag');
});

test('a blob that is made bigger fills out from the size it has, without a jump', () => {
  const blob = makeBlob(0, 0.5);
  run(blob, 1);
  const before = sizeOf(blob).width;
  resize(blob, 2, restRadiusOf(blob) / radiusOf(2));
  assert.ok(Math.abs(restRadiusOf(blob) - 0.5) < 1e-12, 'its rest shape is still the old one at first');
  run(blob, 1 / 240);
  assert.ok(Math.abs(sizeOf(blob).width - before) < 0.02, 'no jump in the first step');
  run(blob, 2);
  assert.equal(blob.fill, 1);
  assert.ok(sizeOf(blob).width > before + 0.3, 'then it has grown');
  assert.ok(isGrounded(blob));
});
