// The answers to what happens in the world: dust where the blob lands, ticks
// jumping off the ground when the world is bumped, paper bits at the flag.
// Each effect starts big and bright, then thins out; none of them lasts long.

import { makeRandom, tracePolyline } from './ink.js';
import { PALETTE } from './palette.js';

/**
 * @typedef {object} Particle
 * @property {'dust' | 'tick' | 'bit' | 'number'} kind
 * @property {number} x  metres, in the level
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {number} age  seconds
 * @property {number} life  seconds
 * @property {number} size  metres
 * @property {number} turn  radians
 * @property {string} colour
 * @property {string} [text]  what a number says
 */

/** How each kind moves: share of gravity it feels, drag per second, spin in rad/s. */
const KINDS = {
  dust: { weight: -0.03, drag: 4, spin: 0 },
  tick: { weight: 0.5, drag: 1, spin: 0 },
  bit: { weight: 0.3, drag: 1.6, spin: 9 },
  number: { weight: 0, drag: 1.5, spin: 0 },
};

export function makeEffects() {
  return { /** @type {Particle[]} */ particles: [], random: makeRandom(7) };
}

function add(effects, kind, x, y, vx, vy, life, size, colour = PALETTE.dust) {
  effects.particles.push({ kind, x, y, vx, vy, age: 0, life, size, turn: effects.random() * 6.28, colour });
}

/**
 * Dust thrown out along the ground from a point, to both sides.
 * @param {{x: number, y: number, nx: number, ny: number}} ground  where, and the ground's normal
 * @param {number} strength  0 to 1
 */
export function puffDust(effects, ground, strength) {
  const { random } = effects;
  const count = 4 + Math.round(strength * 6);
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1;
    const along = side * (1.2 + random() * 2.2) * (0.5 + strength);
    const up = 0.3 + random() * 0.8;
    add(effects, 'dust',
      ground.x + side * 0.25 * random(), ground.y + 0.05,
      along * ground.ny + up * ground.nx, -along * ground.nx + up * ground.ny,
      0.35 + random() * 0.25, 0.1 + random() * 0.12 * (0.6 + strength));
  }
}

/** Ink ticks hopping off the ground on both sides of a point: the world was bumped. */
export function hopTicks(effects, heightAt, x, power) {
  const { random } = effects;
  for (let i = 0; i < 10; i++) {
    const tx = x + (i - 4.5) * 0.8 + (random() - 0.5) * 0.5;
    add(effects, 'tick', tx, heightAt(tx) + 0.08, (random() - 0.5) * 0.6, (1.6 + random() * 2) * power, 0.22 + random() * 0.12, 0.12 + 0.18 * power, PALETTE.ink);
  }
}

/** The colours of a burst: paper at the flag, jam where a blob eats, bursts or joins, spores off a puffball. */
export const BURSTS = {
  paper: [PALETTE.flag, PALETTE.blobLight, PALETTE.paper, PALETTE.blob],
  jam: [PALETTE.blob, PALETTE.blobLight, PALETTE.blobShine],
  spores: [PALETTE.puff, PALETTE.dust, PALETTE.puffSpot],
};

/**
 * Bits bursting from a point, up and outward.
 * @param {{count?: number, speed?: number, spread?: number, colours?: string[]}} [how]
 *   `spread` is the share of a full circle the bits fly into, centred on straight up
 */
export function burstBits(effects, x, y, { count = 44, speed = 5, spread = 0.35, colours = BURSTS.paper } = {}) {
  const { random } = effects;
  for (let i = 0; i < count; i++) {
    const angle = Math.PI * (0.5 + (random() - 0.5) * 2 * spread);
    const fast = speed * (0.6 + random());
    add(effects, 'bit', x, y, Math.cos(angle) * fast, Math.sin(angle) * fast, 0.24 * speed * (1 + random()), 0.07 + random() * 0.07, colours[i % colours.length]);
  }
}

/** A number that rises from a point and fades: what a berry or a homecoming was worth. */
export function floatNumber(effects, x, y, text) {
  effects.particles.push({ kind: 'number', x, y, vx: 0, vy: 1.4, age: 0, life: 1.1, size: 0.5, turn: 0, colour: PALETTE.paper, text });
}

/** Move the particles on by dt seconds under the world's gravity and drop the spent ones. */
export function updateEffects(effects, gravity, dt) {
  for (const p of effects.particles) {
    const kind = KINDS[p.kind];
    const keep = Math.max(0, 1 - kind.drag * dt);
    p.vx = (p.vx + gravity.x * kind.weight * dt) * keep;
    p.vy = (p.vy + gravity.y * kind.weight * dt) * keep;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.turn += kind.spin * dt;
    p.age += dt;
  }
  effects.particles = effects.particles.filter((p) => p.age < p.life);
}

const DRAW = {
  // A puff swells in its first fifth, then shrinks away.
  dust(ctx, p, t) {
    const r = p.size * (0.6 + 1.4 * Math.sqrt(t)) * (1 - t);
    ctx.globalAlpha = 0.9 * (1 - t);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  },
  // A tick is a short stroke along its flight that shortens as it dies.
  tick(ctx, p, t) {
    const speed = Math.hypot(p.vx, p.vy) || 1;
    const len = (p.size * (1 - t)) / speed;
    ctx.globalAlpha = 1;
    ctx.lineWidth = 0.05 * (1 - t * 0.6);
    ctx.lineCap = 'round';
    ctx.strokeStyle = p.colour;
    ctx.beginPath();
    tracePolyline(ctx, [[p.x, p.y], [p.x - p.vx * len, p.y - p.vy * len]]);
    ctx.stroke();
  },
  // A bit of paper tumbles: its width breathes as it turns.
  bit(ctx, p, t) {
    ctx.globalAlpha = Math.min(1, 3 * (1 - t));
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.size, p.size * Math.abs(Math.cos(p.turn)) + 0.01, p.turn * 0.3, 0, Math.PI * 2);
    ctx.fill();
  },
  // A number pops up bigger than it stays, upright in the level's frame, inked round.
  number(ctx, p, t) {
    const pop = 1 + 0.5 * Math.max(0, 1 - t * 6);
    ctx.globalAlpha = Math.min(1, 2.5 * (1 - t));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(pop * p.size * 0.02, -pop * p.size * 0.02);
    ctx.font = '700 50px Fredoka, "Baloo 2", "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(p.text, 0, 0);
    ctx.fillText(p.text, 0, 0);
    ctx.restore();
  },
};

/** Draw the particles in the level's metres (call inside enterWorld). */
export function drawEffects(ctx, effects) {
  for (const p of effects.particles) {
    ctx.fillStyle = p.colour;
    DRAW[p.kind](ctx, p, p.age / p.life);
  }
  ctx.globalAlpha = 1;
}
