#!/usr/bin/env node
// run: serves the game's files. PORT picks the port; a taken port falls
// back to any free one.

import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webm': 'video/webm',
};

/** The file a request path stands for, or null when it points outside the game. */
export function resolveFile(root, requestPath) {
  const path = decodeURIComponent(requestPath.split('?')[0]);
  const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
  return file.startsWith(root.endsWith(sep) ? root : root + sep) ? file : null;
}

async function send(request, response) {
  const file = resolveFile(ROOT, request.url);
  const found = file && (await stat(file).catch(() => null));
  if (!found?.isFile()) {
    response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(response);
}

/** Start serving; resolves with the server once it listens. */
export function serve(port) {
  return new Promise((resolve) => {
    const server = createServer(send);
    server.once('error', () => server.listen(0));
    server.on('listening', () => resolve(server));
    server.listen(port);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(Number(process.env.PORT ?? 5173));
  console.log(`Jub Rolls is at http://localhost:${server.address().port}`);
}
