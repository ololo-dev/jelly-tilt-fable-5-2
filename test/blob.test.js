import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blobArea, blobCentre, createBlob, isInside, nearestOnOutline, restArea, RING_POINTS, shove, SPRINGS, touches } from '../src/core/blob.js';
import { STEP_SECONDS } from '../src/core/constants.js';
import { stepCrowd } from '../src/core/crowd.js';
import { createTerrain } from '../src/core/terrain.js';
import { DOWN, floor, span } from './helpers.js';

const NO_GRAVITY = { x: 0, y: 0 };

function steps(blob, gravity, count, terrain = floor) {
  for (let i = 0; i < count; i++) stepCrowd([blob], terrain, gravity, STEP_SECONDS);
}

test('the blob is a ring of at least twelve points, 1 m across', () => {
  const blob = createBlob(0, 5);
  assert.ok(RING_POINTS >= 12);
  assert.equal(blob.points.length, RING_POINTS);
  assert.ok(Math.abs(span(blob, 'x') - 1) < 1e-9);
  assert.ok(Math.abs(span(blob, 'y') - 1) < 1e-9);
});

test('springs tie every point to its neighbours and across the body', () => {
  const partners = SPRINGS.filter((spring) => spring.a === 0 || spring.b === 0);
  assert.equal(partners.length, 6);
});

test('left alone in free space the round shape is in balance: skin against pressure', () => {
  const blob = createBlob(0, 5);
  steps(blob, NO_GRAVITY, 120);
  assert.ok(Math.abs(span(blob, 'x') - 1) < 1e-6);
  assert.ok(Math.abs(blobArea(blob) / restArea(blob) - 1) < 1e-6);
});

test('it falls at 10 m/s² and is not on the ground while in the air', () => {
  const blob = createBlob(0, 20);
  steps(blob, DOWN, 60);
  const centre = blobCentre(blob);
  assert.ok(Math.abs(centre.vy + 5) < 0.2, `fell at ${centre.vy}`);
  assert.equal(blob.grounded, false);
});

test('landing flattens it against the ground, and no point goes under', () => {
  const blob = createBlob(0, 3);
  let flattest = 1;
  for (let i = 0; i < 240; i++) {
    steps(blob, DOWN, 1);
    flattest = Math.min(flattest, span(blob, 'y'));
    assert.ok(blob.points.every((point) => point.y >= 0));
  }
  assert.ok(flattest < 0.75, `only flattened to ${flattest}`);
  assert.equal(blob.grounded, true);
});

test('the flattening is the ring itself: points on the ground, the rest bulging out', () => {
  const blob = createBlob(0, 0.5);
  steps(blob, DOWN, 360);
  const onGround = blob.points.filter((point) => point.y < 1e-6).length;
  assert.ok(onGround >= 3, `${onGround} points on the ground`);
  assert.ok(span(blob, 'x') > 1.02 && span(blob, 'y') < 0.95);
});

test('free again, it springs back to round', () => {
  const blob = createBlob(0, 0.5);
  steps(blob, DOWN, 240);
  shove(blob, 0, 3);
  steps(blob, NO_GRAVITY, 180);
  assert.ok(Math.abs(span(blob, 'x') - span(blob, 'y')) < 0.02);
  assert.ok(Math.abs(span(blob, 'y') - 1) < 0.02);
});

test('squeezed, the pressure inside pushes back', () => {
  const blob = createBlob(0, 5);
  for (const point of blob.points) point.y = 5 + (point.y - 5) * 0.6;
  const squeezed = span(blob, 'y');
  steps(blob, NO_GRAVITY, 5);
  assert.ok(span(blob, 'y') > squeezed);
});

test('a shove adds the same speed to every point', () => {
  const blob = createBlob(0, 5);
  shove(blob, 2, 7);
  assert.ok(blob.points.every((point) => point.vy === 7 && point.vx === 2));
});

test('a blob of size n has n times the body and is √n times as wide', () => {
  const four = createBlob(0, 5, 4);
  assert.ok(Math.abs(span(four, 'x') - 2) < 1e-9);
  assert.ok(Math.abs(blobArea(four) / blobArea(createBlob(0, 5)) - 4) < 1e-9);
  assert.ok(Math.abs(restArea(four) - blobArea(four)) < 1e-9);
});

test('a blob that has grown swells to its new size, and stays in balance there', () => {
  const blob = createBlob(0, 5);
  blob.size = 4;
  steps(blob, NO_GRAVITY, 30);
  assert.ok(span(blob, 'x') > 1.2 && span(blob, 'x') < 1.9);
  steps(blob, NO_GRAVITY, 240);
  assert.ok(Math.abs(span(blob, 'x') - 2) < 0.01, `ended ${span(blob, 'x')} wide`);
});

test('a grown blob is as soft for its size: it flattens on the ground by the same share', () => {
  const shares = [1, 4].map((size) => {
    const blob = createBlob(0, Math.sqrt(size) / 2, size);
    steps(blob, DOWN, 480);
    return span(blob, 'y') / Math.sqrt(size);
  });
  assert.ok(shares[1] < 0.95);
  assert.ok(Math.abs(shares[0] - shares[1]) < 0.12, `flattened to ${shares}`);
});

test('a spot is inside the outline or it is not', () => {
  const blob = createBlob(0, 5);
  assert.equal(isInside(blob, 0.1, 5.1), true);
  assert.equal(isInside(blob, 0.6, 5), false);
  assert.equal(isInside(blob, 0, 6), false);
});

test('the nearest spot on the outline to a point outside lies between two ring points', () => {
  const blob = createBlob(0, 5);
  const edge = nearestOnOutline(blob, 2, 5);
  assert.ok(Math.abs(edge.x - 0.5) < 0.01 && Math.abs(edge.y - 5) < 0.1);
  assert.ok(Math.abs(edge.distance - 1.5) < 0.01);
  assert.ok(blob.points.includes(edge.a) && blob.points.includes(edge.b));
  assert.ok(edge.along >= 0 && edge.along <= 1);
});

test('a blob touches a round thing that is inside it or within reach of its skin', () => {
  const blob = createBlob(0, 5);
  assert.equal(touches(blob, 0, 5, 0.2), true);
  assert.equal(touches(blob, 0.65, 5, 0.2), true);
  assert.equal(touches(blob, 0.8, 5, 0.2), false);
});

test('a box that moves carries what stands on it: friction is against the moving surface', () => {
  const box = { x: -5, y: 0, width: 10, height: 0.5, vx: 2, vy: 0 };
  const terrain = createTerrain({ ground: [[[-50, 50], [-50, 0], [50, 0], [50, 50]]] });
  terrain.boxes.push(box);
  const blob = createBlob(0, 1);
  steps(blob, DOWN, 240, terrain);
  assert.ok(blobCentre(blob).vx > 1.5, `carried at ${blobCentre(blob).vx}`);
});
