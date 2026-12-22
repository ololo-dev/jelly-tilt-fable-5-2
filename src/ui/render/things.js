// The four kinds of thing, each drawn as what it is: a drum with a skin
// that gives, air that moves, thorns, and a raft on its track.

import { chance, PALETTE } from './palette.js';

/** A box of the level as canvas arguments. */
function box(thing) {
  return [thing.x, thing.y, thing.width, thing.height];
}

/** How low the blobs press the skin of a drum at x: the skin's own height where none does. */
function skinAt(drum, blobs, x) {
  let low = drum.y + drum.height;
  for (const blob of blobs) {
    for (const point of blob.points) {
      if (Math.abs(point.x - x) < 0.35 && point.y > drum.y) low = Math.min(low, point.y);
    }
  }
  return low;
}

function drawDrum(ctx, drum, world) {
  ctx.fillStyle = PALETTE.drum;
  ctx.fillRect(...box(drum));
  ctx.strokeStyle = PALETTE.drumSkin;
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  const laces = Math.round(drum.width / 0.4);
  const lace = drum.width / laces;
  for (let i = 0; i < laces; i++) {
    ctx.moveTo(drum.x + i * lace, drum.y + drum.height);
    ctx.lineTo(drum.x + (i + 0.5) * lace, drum.y);
    ctx.lineTo(drum.x + (i + 1) * lace, drum.y + drum.height);
  }
  ctx.stroke();
  ctx.lineWidth = 0.16;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(drum.x, drum.y + drum.height);
  for (let x = drum.x + 0.25; x < drum.x + drum.width; x += 0.25) ctx.lineTo(x, skinAt(drum, world.blobs, x));
  ctx.lineTo(drum.x + drum.width, drum.y + drum.height);
  ctx.stroke();
}

const STREAK_GAP = 0.8; // metres between the streaks of a wind
const STREAK_LENGTH = 0.9;

function drawWind(ctx, air, world, seconds) {
  const [px, py] = air.push;
  const strength = Math.sqrt(px * px + py * py);
  const [ux, uy] = [px / strength, py / strength];
  const across = Math.abs(ux) * air.height + Math.abs(uy) * air.width;
  const run = Math.abs(ux) * air.width + Math.abs(uy) * air.height;
  ctx.save();
  ctx.beginPath();
  ctx.rect(...box(air));
  ctx.clip();
  ctx.fillStyle = PALETTE.cloud;
  ctx.globalAlpha = 0.14;
  ctx.fillRect(...box(air));
  ctx.translate(air.x + air.width / 2, air.y + air.height / 2);
  ctx.transform(ux, uy, -uy, ux, 0, 0); // x runs with the wind
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = PALETTE.cloud;
  ctx.lineWidth = 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i * STREAK_GAP < across; i++) {
    const drift = (seconds * strength * 0.35 + chance(i + 1) * run) % run;
    const side = i * STREAK_GAP - across / 2 + STREAK_GAP / 2;
    ctx.moveTo(drift - run / 2, side);
    ctx.lineTo(drift - run / 2 + STREAK_LENGTH, side);
    ctx.moveTo(drift - run / 2 + STREAK_LENGTH - 0.22, side + 0.16);
    ctx.lineTo(drift - run / 2 + STREAK_LENGTH, side);
    ctx.lineTo(drift - run / 2 + STREAK_LENGTH - 0.22, side - 0.16);
  }
  ctx.stroke();
  ctx.restore();
}

const SPIKE_WIDTH = 0.25;

/** Thorns are drawn a little taller than the patch, each spike its own height. */
function spikeHeight(patch, i) {
  return patch.height * (1 + 0.6 * chance(i + patch.x));
}

function drawThorns(ctx, patch) {
  const spikes = Math.round(patch.width / SPIKE_WIDTH);
  const step = patch.width / spikes;
  ctx.fillStyle = PALETTE.thorn;
  ctx.beginPath();
  ctx.moveTo(patch.x, patch.y);
  for (let i = 0; i < spikes; i++) {
    const tall = spikeHeight(patch, i);
    ctx.lineTo(patch.x + (i + 0.5) * step, patch.y + tall);
    ctx.lineTo(patch.x + (i + 1) * step, patch.y + 0.08);
  }
  ctx.lineTo(patch.x + patch.width, patch.y);
  ctx.fill();
  ctx.fillStyle = PALETTE.berry;
  for (let i = 0; i < spikes; i++) {
    const tall = spikeHeight(patch, i);
    ctx.beginPath();
    ctx.arc(patch.x + (i + 0.5) * step, patch.y + tall, 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrack(ctx, raft) {
  const middle = [raft.width / 2, raft.height / 2];
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 0.07;
  ctx.setLineDash([0.12, 0.3]);
  ctx.beginPath();
  ctx.moveTo(raft.from[0] + middle[0], raft.from[1] + middle[1]);
  ctx.lineTo(raft.to[0] + middle[0], raft.to[1] + middle[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function drawRaft(ctx, raft) {
  drawTrack(ctx, raft);
  ctx.fillStyle = PALETTE.wood;
  ctx.strokeStyle = PALETTE.woodDark;
  ctx.lineWidth = 0.08;
  for (const part of raft.parts) {
    ctx.beginPath();
    ctx.roundRect(...box(part), 0.1);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  for (let x = raft.x + 0.6; x < raft.x + raft.width - 0.2; x += 0.6) {
    ctx.moveTo(x, raft.y + 0.08);
    ctx.lineTo(x, raft.y + Math.min(raft.height, 0.6) - 0.08);
  }
  ctx.stroke();
}

// Rafts and air are behind the island, so that a pillar rises out of the
// ground; drums and thorns lie on top of it.
const DRAW = {
  platform: { layer: 'behind', draw: drawRaft },
  wind: { layer: 'behind', draw: drawWind },
  bouncer: { layer: 'front', draw: drawDrum },
  thorns: { layer: 'front', draw: drawThorns },
};

/** Draw the things of one layer, 'behind' or 'front' of the island. */
export function drawThings(ctx, world, seconds, layer) {
  for (const thing of world.things) {
    const kind = DRAW[thing.kind];
    if (kind.layer === layer) kind.draw(ctx, thing, world, seconds);
  }
}
