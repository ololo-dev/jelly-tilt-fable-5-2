import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fakeWindow } from './helpers/fakePage.js';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('the page loads one script, src/main.js, as a module, and has no code of its own', () => {
  const scripts = [...page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1);
  const [, attributes, inside] = scripts[0];
  assert.match(attributes, /type="module"/);
  assert.match(attributes, /src="src\/main\.js"/);
  assert.equal(inside.trim(), '');
});

test('main.js starts the game on the window and leaves window.dollop for the checks', async () => {
  const window = fakeWindow('?level=1');
  globalThis.window = window;
  try {
    await import('../src/main.js');
  } finally {
    delete globalThis.window;
  }
  assert.equal(typeof window.dollop.snapshot, 'function');
  window.runFrame(0);
  const seen = window.dollop.snapshot();
  assert.equal(seen.level, 1);
  assert.equal(seen.paused, false);
  assert.deepEqual(window.dollop.errors ?? [], []);
});
