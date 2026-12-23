// The plants as they are drawn: every stem bent the way its spring stands, with
// the flower or the seed head of its region on top. One pass for each colour, so
// a meadow of hundreds of stems is a handful of strokes and fills.

import { stemOf } from './plants.js';

function traceStem(ctx, plant, stem) {
  ctx.moveTo(plant.x, plant.y - 0.03);
  ctx.quadraticCurveTo(stem.bow[0], stem.bow[1], stem.tip[0], stem.tip[1]);
}

const dot = (ctx, x, y, r) => {
  ctx.moveTo(x + r, y);
  ctx.arc(x, y, r, 0, Math.PI * 2);
};

/** The flowers: what is drawn in the petal colour and what in the colour of the heart. */
const FLOWERS = {
  // Five round petals around a yolk.
  daisy: {
    petal(ctx, [x, y], angle) {
      for (let i = 0; i < 5; i++) dot(ctx, x + 0.062 * Math.cos(angle + i * 1.257), y + 0.062 * Math.sin(angle + i * 1.257), 0.042);
    },
    heart: (ctx, [x, y]) => dot(ctx, x, y, 0.036),
  },
  // A bell that hangs from the bowed tip, with a dark clapper.
  bell: {
    petal(ctx, [x, y], angle) {
      const droop = angle + Math.sign(angle || 1) * 0.5;
      const bx = x + Math.sin(droop) * 0.05;
      ctx.moveTo(bx - 0.07, y - 0.13);
      ctx.quadraticCurveTo(bx - 0.075, y + 0.02, bx, y + 0.03);
      ctx.quadraticCurveTo(bx + 0.075, y + 0.02, bx + 0.07, y - 0.13);
      ctx.closePath();
    },
    heart: (ctx, [x, y], angle) => dot(ctx, x + Math.sin(angle + Math.sign(angle || 1) * 0.5) * 0.05, y - 0.14, 0.022),
  },
  // A small frost star: six thin points.
  star: {
    petal(ctx, [x, y], angle) {
      for (let i = 0; i < 6; i++) {
        const a = angle + i * 1.047;
        ctx.moveTo(x + 0.02 * Math.cos(a - 0.9), y + 0.02 * Math.sin(a - 0.9));
        ctx.lineTo(x + 0.095 * Math.cos(a), y + 0.095 * Math.sin(a));
        ctx.lineTo(x + 0.02 * Math.cos(a + 0.9), y + 0.02 * Math.sin(a + 0.9));
      }
    },
    heart: (ctx, [x, y]) => dot(ctx, x, y, 0.026),
  },
};

/** The tall plants: the lines that go with the stem, and what is filled in the seed colour. */
const TALLS = {
  // A reed: one long leaf, and a seed head near the top.
  reed: {
    lines: (ctx, plant) => traceStem(ctx, plant, stemOf(plant, plant.height * 0.55, 0.5)),
    seed(ctx, plant, stem) {
      const [x, y] = stem.tip;
      ctx.moveTo(x, y);
      ctx.ellipse(x - Math.sin(stem.angle) * 0.09, y - Math.cos(stem.angle) * 0.09, 0.04, 0.11, -stem.angle, 0, Math.PI * 2);
    },
  },
  // A fern: leaflets on both sides of an arched stalk, and a curled tip.
  fern: {
    lines(ctx, plant, stem) {
      for (let i = 1; i <= 5; i++) {
        const at = stemOf(plant, (plant.height * i) / 6);
        const reach = 0.16 * (1 - i / 7);
        for (const side of [-1, 1]) {
          ctx.moveTo(at.tip[0], at.tip[1]);
          ctx.lineTo(at.tip[0] + side * reach * Math.cos(stem.angle) + 0.03 * Math.sin(stem.angle), at.tip[1] - side * reach * Math.sin(stem.angle) + 0.05);
        }
      }
    },
    seed: (ctx, plant, stem) => dot(ctx, stem.tip[0], stem.tip[1], 0.035),
  },
  // A bare sprig with two side twigs and frost beads at the ends.
  sprig: {
    lines(ctx, plant, stem) {
      for (const [part, lean] of [[0.5, -0.7], [0.72, 0.6]]) {
        const from = stemOf(plant, plant.height * part);
        ctx.moveTo(from.tip[0], from.tip[1]);
        ctx.lineTo(from.tip[0] + Math.sin(stem.angle + lean) * 0.2, from.tip[1] + Math.cos(stem.angle + lean) * 0.2);
      }
    },
    seed(ctx, plant, stem) {
      dot(ctx, stem.tip[0], stem.tip[1], 0.04);
      for (const [part, lean] of [[0.5, -0.7], [0.72, 0.6]]) {
        const from = stemOf(plant, plant.height * part);
        dot(ctx, from.tip[0] + Math.sin(stem.angle + lean) * 0.2, from.tip[1] + Math.cos(stem.angle + lean) * 0.2, 0.032);
      }
    },
  },
};

/** What each kind draws in each pass: its lines, what is filled like a petal, what like a heart or seed. */
const PASSES = {
  grass: {
    lines(ctx, plant) {
      for (const blade of plant.blades) traceStem(ctx, plant, stemOf(plant, plant.height * blade.length, blade.lean));
    },
  },
  flower: {
    lines: (ctx, plant) => traceStem(ctx, plant, stemOf(plant, plant.height)),
    petal: (ctx, plant, kinds) => FLOWERS[kinds.flower].petal(ctx, stemOf(plant, plant.height).tip, stemOf(plant, plant.height).angle),
    heart: (ctx, plant, kinds) => FLOWERS[kinds.flower].heart(ctx, stemOf(plant, plant.height).tip, stemOf(plant, plant.height).angle),
  },
  tall: {
    lines(ctx, plant, kinds) {
      const stem = stemOf(plant, plant.height);
      traceStem(ctx, plant, stem);
      TALLS[kinds.tall].lines(ctx, plant, stem);
    },
    heart: (ctx, plant, kinds) => TALLS[kinds.tall].seed(ctx, plant, stemOf(plant, plant.height)),
  },
};

function tracePass(ctx, plants, pass, kinds) {
  ctx.beginPath();
  for (const plant of plants) PASSES[plant.kind][pass]?.(ctx, plant, kinds);
}

/**
 * Draw the plants of one layer, in the level's own metres (call inside enterWorld): the
 * dark grass behind the ground's edge, or everything that stands in front of it.
 * @param {import('./regions.js').Region} region
 * @param {boolean} front
 */
export function drawPlants(ctx, plants, span, region, front) {
  const { tones, plants: kinds } = region;
  const seen = plants.filter((plant) => plant.front === front && plant.x > span.min && plant.x < span.max);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.055;
  ctx.strokeStyle = front ? tones.grassRim : tones.grass;
  tracePass(ctx, seen, 'lines', kinds);
  ctx.stroke();
  if (!front) return;
  ctx.fillStyle = tones.petal;
  tracePass(ctx, seen, 'petal', kinds);
  ctx.fill();
  ctx.fillStyle = tones.heart;
  tracePass(ctx, seen.filter((plant) => plant.kind === 'flower'), 'heart', kinds);
  ctx.fill();
  ctx.fillStyle = tones.seed;
  tracePass(ctx, seen.filter((plant) => plant.kind === 'tall'), 'heart', kinds);
  ctx.fill();
}
