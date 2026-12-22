import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVEL_1 } from './helpers/drive.js';
import { closestSurface, contactAt, footOf, heightAt, isSolid, makeSolid, makeTerrain, withSolid } from '../src/rules/terrain.js';

const { terrain } = LEVEL_1;

test('the ground runs in straight lines through the points of the brief', () => {
  assert.equal(terrain.strips[0].length, 12);
  assert.equal(heightAt(terrain, 4), 2); // B-C is flat
  assert.equal(heightAt(terrain, 11), 1.25); // halfway down C-D
  assert.equal(heightAt(terrain, 17), 0.5); // the dip D-E
  assert.equal(heightAt(terrain, 23), 1.25); // halfway up E-F
  assert.equal(heightAt(terrain, 34), 3.2); // the shelf H-I
  assert.equal(heightAt(terrain, 47), 1.7); // J-K, where the flag stands
});

test('the ledge G-H is a step 1.2 m high', () => {
  assert.equal(heightAt(terrain, 29.999), 2);
  assert.equal(heightAt(terrain, 30), 3.2);
  assert.ok(Math.abs(heightAt(terrain, 30) - heightAt(terrain, 29.999) - 1.2) < 1e-9);
});

test('everything under the line is solid, and so is everything past the end walls', () => {
  assert.equal(isSolid(terrain, 4, 1.99), true);
  assert.equal(isSolid(terrain, 4, 2.01), false);
  assert.equal(isSolid(terrain, 17, 0.4), true);
  assert.equal(isSolid(terrain, 17, 0.6), false);
  assert.equal(isSolid(terrain, 31, 3), true); // inside the ledge
  assert.equal(isSolid(terrain, 29, 3), false); // in front of it
  assert.equal(isSolid(terrain, -0.1, 5), true); // behind wall A-B
  assert.equal(isSolid(terrain, 50.1, 5), true); // behind wall K-L
});

test('the closest surface point comes with a normal pointing into the open air', () => {
  const floor = closestSurface(terrain, 4, 2.6);
  assert.deepEqual([floor.x, floor.y, floor.nx, floor.ny], [4, 2, 0, 1]);
  assert.ok(Math.abs(floor.depth - 0.6) < 1e-12);
  const leftWall = closestSurface(terrain, 0.3, 5);
  assert.deepEqual([leftWall.nx, leftWall.ny], [1, 0]);
  const ledge = closestSurface(terrain, 29.8, 2.6);
  assert.deepEqual([ledge.x, ledge.nx, ledge.ny], [30, -1, 0]);
  const rightWall = closestSurface(terrain, 49.9, 5);
  assert.deepEqual([rightWall.nx, rightWall.ny], [-1, 0]);
});

test('a slope pushes back along its own normal', () => {
  const slope = closestSurface(terrain, 11, 1.5);
  const length = Math.hypot(6, 1.5);
  assert.ok(Math.abs(slope.nx - 1.5 / length) < 1e-12);
  assert.ok(Math.abs(slope.ny - 6 / length) < 1e-12);
});

test('a point in the air has no contact; a point in the ground is pushed back to the surface', () => {
  assert.equal(contactAt(terrain, 4, 2.5), null);
  const contact = contactAt(terrain, 4, 1.9);
  assert.equal(contact.y, 2);
  assert.ok(Math.abs(contact.ny - 1) < 1e-12);
  const inWall = contactAt(terrain, 30.05, 2.8);
  assert.equal(inWall.x, 30);
  assert.ok(Math.abs(inWall.nx + 1) < 1e-12);
});

test('a point exactly on the surface keeps the face normal', () => {
  const contact = contactAt(terrain, 4, 1.9999999999999);
  assert.deepEqual([contact.nx, contact.ny], [0, 1]);
});

test('deep in a corner the way out leads to the corner', () => {
  const corner = contactAt(terrain, 30.02, 1.98); // under the floor and behind the ledge face
  assert.deepEqual([corner.x, corner.y], [30, 2]);
  assert.ok(corner.nx < 0 && corner.ny > 0);
});

test('any list of points makes a terrain', () => {
  const ramp = makeTerrain([[{ x: 0, y: 0 }, { x: 10, y: 5 }]]);
  assert.equal(ramp.tops.length, 1);
  assert.equal(heightAt(ramp, 4), 2);
  assert.equal(heightAt(ramp, 11), -Infinity);
});

test('a solid piece can be stood in a terrain without changing the terrain it came from', () => {
  const terrain = makeTerrain([[{ x: 0, y: 5 }, { x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 5 }]]);
  const post = makeSolid([{ x: 9, y: -1 }, { x: 9, y: 3 }, { x: 10, y: 3 }, { x: 10, y: -1 }]);
  const withPost = withSolid(terrain, post);
  assert.equal(isSolid(withPost, 9.5, 2), true);
  assert.equal(isSolid(terrain, 9.5, 2), false);
  assert.equal(isSolid(withPost, 9.5, 3.5), false, 'above the post');
  const contact = contactAt(withPost, 9.1, 2);
  assert.ok(contact.nx < -0.9, 'its side pushes back sideways');
  assert.equal(heightAt(withPost, 9.5), 0, 'the ground under it is the ground it was');
});

test('a thing stands on the ground at its x, above it, or at a height of its own', () => {
  const terrain = makeTerrain([[{ x: 0, y: 5 }, { x: 0, y: 2 }, { x: 10, y: 2 }], [{ x: 14, y: 3 }, { x: 20, y: 3 }, { x: 20, y: 5 }]]);
  assert.equal(footOf(terrain, { x: 5 }), 2);
  assert.equal(footOf(terrain, { x: 16, above: 1.5 }), 4.5);
  assert.equal(footOf(terrain, { x: 12, y: -1 }), -1, 'over the pit only a height of its own will do');
});
