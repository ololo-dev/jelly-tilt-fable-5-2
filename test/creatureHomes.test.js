import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/rules/levels.js';
import { heightAt } from '../src/rules/terrain.js';
import { berryGround, takenBy } from '../src/view/plantBeds.js';
import { regionOf } from '../src/view/regions.js';
import { live, one, settle, worldAt } from './helpers/settled.js';

test('the creatures of a level are settled the same on every visit, the kinds of its region in turn', () => {
  for (const level of LEVELS) {
    const creatures = settle(level);
    assert.deepEqual(settle(level), creatures);
    assert.ok(creatures.length >= 2, `level ${level.id} is lived in`);
    const kinds = regionOf(level.id).creatures;
    creatures.forEach((creature, i) => {
      assert.ok(kinds.includes(creature.kind));
      if (i) assert.equal(kinds.indexOf(creature.kind), (kinds.indexOf(creatures[i - 1].kind) + 1) % kinds.length, 'each kind in its turn');
    });
  }
});

test('they live on flat ground inside the level, away from the start', () => {
  for (const level of LEVELS) {
    for (const creature of settle(level)) {
      const { terrain } = level;
      assert.ok(creature.home > terrain.minX && creature.home < terrain.maxX);
      assert.ok(Math.abs(creature.home - level.startX) >= 2, `level ${level.id}: not where the blob starts`);
      assert.ok(creature.range[0] <= creature.home && creature.range[1] >= creature.home);
      assert.ok(Math.abs(heightAt(terrain, creature.range[0]) - heightAt(terrain, creature.range[1])) < 0.15, `level ${level.id}: its patch is flat`);
    }
  }
});

test('nobody lives on a thing, on a plate, at the flag or under a low berry, and nobody wanders there', () => {
  for (const level of LEVELS) {
    const taken = [...takenBy(level), ...berryGround(level, 0.4)];
    for (const creature of settle(level)) {
      for (const [from, to] of taken) {
        assert.ok(creature.range[1] < from || creature.range[0] > to, `level ${level.id}: the ${creature.kind} at ${creature.home.toFixed(1)} can reach ${from} to ${to}`);
      }
    }
  }
});

test('a flier knows the roof over its home and keeps under it', () => {
  const low = settle(LEVELS[5]).filter((creature) => creature.headroom < 2);
  assert.ok(low.length >= 1, 'somebody in The Weighbridge lives under a rock');
  const flit = { ...one('flit'), headroom: 1.4 };
  const world = worldAt(flit.x + 1);
  live([flit], world, 3);
  assert.ok(flit.hide > 0.9 && flit.air.y > 0.3 && flit.air.y < 1.4 - 0.3, `it flies at ${flit.air.y}`);
  const free = one('flit');
  live([free], world, 3);
  assert.ok(free.air.y > 1.8, 'under the open sky it goes higher');
});
