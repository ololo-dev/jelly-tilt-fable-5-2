// The creatures on the real page: each kind keeps its habit when the blob comes
// by, and all of them answer to tilt and bump.

import assert from 'node:assert/strict';
import { hold, openGame, snapshot, until } from '../browser.js';

// Runs in the page. Watches every creature of a level while the demo plays it: how near a blob came,
// the most it ever hid, flew and walked, whether it looked at the blob and kept to its far side.
function watchInPage() {
  const seen = new Map();
  const fresh = (creature) => ({ kind: creature.kind, hid: 0, flew: 0, from: creature.x, walked: 0, looks: [], flees: [], near: 99 });
  const between = (far, from, to) => far > from && far < to;
  const judge = (row, creature, dx, far, alone) => {
    if (alone && between(far, 1.5, 5)) row.looks.push(Math.sign(creature.lookX) === Math.sign(dx));
    if (creature.airY > 1 && between(far, 1, 2)) row.flees.push(Math.sign(creature.airX) !== Math.sign(dx));
  };
  const note = (s, creature, i) => {
    const dx = s.blobs.map((blob) => blob.x - creature.x).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 99;
    const far = Math.abs(dx);
    const row = seen.get(i) ?? fresh(creature);
    row.hid = Math.max(row.hid, creature.hide);
    row.flew = Math.max(row.flew, creature.airY);
    row.walked = Math.max(row.walked, Math.abs(creature.x - row.from));
    row.near = Math.min(row.near, far);
    judge(row, creature, dx, far, s.blobs.length === 1);
    seen.set(i, row);
  };
  return new Promise((done) => {
    const tick = () => {
      const s = window.dollop.snapshot();
      if (s.finished) return done([...seen.values()]);
      s.living.creatures.forEach((creature, i) => note(s, creature, i));
      return window.requestAnimationFrame(tick);
    };
    tick();
  });
}

const watchCreatures = (page) => page.evaluate(watchInPage);

const share = (flags) => flags.filter(Boolean).length / (flags.length || 1);

/** What each kind must have done by the end of a level in which a blob passed it. */
const HABITS = {
  tuck: (row) => assert.ok(row.hid > 0.9 && row.walked === 0, 'a tuck hides where it is when a blob comes near'),
  flit: (row) => assert.ok(row.hid > 0.9 && row.flew > 0.5 && share(row.flees) > 0.6, `a flit takes off and keeps to the far side of the blob (${JSON.stringify({ ...row, looks: 0, flees: share(row.flees) })})`),
  gawp: (row) => assert.ok(row.hid === 0 && row.looks.length > 3 && share(row.looks) > 0.8, 'a gawp does not hide: it watches the blob'),
  dawdle: (row) => assert.ok(row.walked > 0.15, `a dawdle carries on crawling (${row.walked.toFixed(2)} m)`),
};

export async function checkCreatures() {
  const kinds = new Set();
  for (const level of [1, 5]) {
    const game = await openGame({ query: `?level=${level}&demo` });
    const rows = (await watchCreatures(game.page)).filter((row) => row.near < 1);
    for (const row of rows) {
      HABITS[row.kind](row);
      kinds.add(row.kind);
    }
    assert.deepEqual(game.errors, []);
    await game.close();
  }
  assert.deepEqual([...kinds].sort(), ['dawdle', 'flit', 'gawp', 'tuck'], 'every kind was met');
  const game = await openGame({ query: '?level=1' });
  const { page } = game;
  await hold(game, 'left');
  await until(page, 's.tilt < -0.52');
  await page.waitForTimeout(700);
  const leaning = (await snapshot(page)).living.creatures;
  assert.ok(leaning.every((creature) => creature.slide < -0.05 && creature.cling > 0.9), 'every creature slides to the low side and holds on');
  await hold(game, 'both');
  await until(page, 's.charge === 1');
  await hold(game, 'none');
  await until(page, 's.bumps === 1');
  await page.waitForTimeout(120);
  const bumped = (await snapshot(page)).living.creatures;
  assert.ok(bumped.every((creature) => creature.startle > 0.3 && (creature.lift > 0 || creature.hide > 0.3)), 'a bump throws or startles every one of them');
  await game.close();
  console.log('ok  creatures: tuck hides, flit flees, gawp watches, dawdle carries on; all slide with the tilt and jump at a bump');
}
