import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creatureFigure, plantFigure } from '../src/view/mapFigures.js';
import { REGIONS } from '../src/view/regions.js';

const sound = (svg) => !svg.includes('undefined') && !svg.includes('NaN');

test('every plant of every region has a figure', () => {
  for (const region of REGIONS) {
    for (const kind of ['grass', region.plants.flower, region.plants.tall]) {
      const svg = plantFigure(kind, 10, 20, 30, region.tones, 1.5);
      assert.ok(svg.startsWith('<g transform="translate(10.0,20.0) scale(30)">') && svg.includes(`data-kind="${kind}"`), kind);
      assert.ok(sound(svg), kind);
    }
  }
});

test('every creature of every region has a figure, in the fur of the region', () => {
  for (const region of REGIONS) {
    for (const kind of region.creatures) {
      const svg = creatureFigure(kind, 10, 20, 30, region.tones);
      assert.ok(svg.includes(`class="map-creature" data-kind="${kind}"`) && svg.includes(region.tones.fur), kind);
      assert.ok(sound(svg), kind);
    }
  }
});

test('a creature looks the way it faces, and the flier hovers over the ground', () => {
  const { tones } = REGIONS[1];
  assert.ok(creatureFigure('gawp', 50, 80, 30, tones, -1).includes('scale(-30,30)'));
  assert.ok(creatureFigure('gawp', 50, 80, 30, tones, 1).includes('translate(50.0,80.0) scale(30,30)'));
  assert.ok(creatureFigure('flit', 50, 80, 30, tones).includes('translate(50.0,65.0)'));
});

test('the figures keep the colours of their region and none of the colours of what acts on a blob', () => {
  const loud = ['#E5306B', '#D4245F', '#F7B52B', '#F6EBCF'];
  for (const region of REGIONS) {
    const svg = [...region.creatures.map((kind) => creatureFigure(kind, 0, 0, 30, region.tones)), plantFigure(region.plants.flower, 0, 0, 30, region.tones), plantFigure(region.plants.tall, 0, 0, 30, region.tones)].join('');
    for (const colour of loud) assert.ok(!svg.toUpperCase().includes(colour), `${region.key} uses ${colour}`);
  }
});
