// A flat level for tests, and what to read off the blobs that stand on it.

import { centreOf, levelOf } from './drive.js';

export const DEGREES = Math.PI / 180;

export const FLAT_GROUND = [[[0, 10], [0, 0], [40, 0], [40, 10]]];

export const FLAT = levelOf({ ground: FLAT_GROUND, start: 5, flag: 39 });

export const xs = (world) => world.blobs.map((blob) => centreOf(blob).x).sort((a, b) => a - b);

export const sizes = (world) => world.blobs.map((blob) => blob.size).sort();
