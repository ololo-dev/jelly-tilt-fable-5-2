import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { TUNES, describeTune } from '../src/sound/tunes.js';
import { REGIONS } from '../src/view/regions.js';

test('the music command prints one line of JSON for each tune, the same on every run', () => {
  const run = () => execFileSync(process.execPath, ['bin/music.js'], { encoding: 'utf8' });
  const first = run();
  assert.equal(run(), first);
  const lines = first.trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(lines, TUNES.map(describeTune));
  assert.ok(lines.length >= 4);
  for (const line of lines) {
    assert.deepEqual(Object.keys(line), ['tune', 'for', 'tempo', 'key', 'bars', 'voices', 'notes']);
    assert.ok(Number.isInteger(line.bars) && Number.isInteger(line.voices) && Number.isInteger(line.notes) && line.notes > line.bars);
  }
  assert.deepEqual(lines.map((line) => line.for), ['map', ...REGIONS.map((region) => region.name)]);
});
