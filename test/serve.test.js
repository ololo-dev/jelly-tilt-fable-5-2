import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { resolveFile, serve } from '../bin/serve.js';

const server = await serve(0);
const origin = `http://localhost:${server.address().port}`;
after(() => server.close());

test('the page and its modules are served with their types', async () => {
  const page = await fetch(`${origin}/?demo`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.match(await page.text(), /<canvas id="scene"/);
  const module = await fetch(`${origin}/src/core/constants.js`);
  assert.match(module.headers.get('content-type'), /text\/javascript/);
  await module.arrayBuffer();
});

test('what is not there is a 404', async () => {
  assert.equal((await fetch(`${origin}/nothing.js`)).status, 404);
  assert.equal((await fetch(`${origin}/src/`)).status, 404);
});

test('paths cannot climb out of the game', () => {
  assert.equal(resolveFile('/srv/game/', '/../secret'), null);
  assert.equal(resolveFile('/srv/game/', '/%2e%2e/%2e%2e/etc/passwd'), null);
  assert.equal(resolveFile('/srv/game/', '/styles.css?x=1'), '/srv/game/styles.css');
  assert.equal(resolveFile('/srv/game', '/'), '/srv/game/index.html');
});

test('a taken port falls back to a free one', async () => {
  const second = await serve(server.address().port);
  assert.notEqual(second.address().port, server.address().port);
  second.close();
});
