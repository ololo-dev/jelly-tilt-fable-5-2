#!/usr/bin/env node
// The `run:` command: serves the game's files as they are (no build step), and keeps
// the leaderboard: runs are sent to /api, judged under the rules and kept in a file.

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeBoard } from '../src/board/board.js';
import { LEVELS } from '../src/rules/levels.js';
import { makeApi } from '../src/server/api.js';
import { loadJson, saveJson } from '../src/server/keep.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
/** Where the tables are kept between restarts, unless BOARD_FILE names another place. */
const BOARD_FILE = join(ROOT, 'data', 'board.json');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webm': 'video/webm',
  '.json': 'application/json',
};

function fileFor(url) {
  const path = normalize(decodeURIComponent(new URL(url, 'http://localhost').pathname));
  const file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path);
  return file.startsWith(ROOT) && existsSync(file) && statSync(file).isFile() ? file : null;
}

/**
 * Start serving on `port`; resolves with the server once it listens.
 * @param {string | null} [boardFile]  where the tables are kept; null keeps them in memory only
 */
export function serve(port, boardFile = null) {
  const board = makeBoard(LEVELS, boardFile && loadJson(boardFile));
  const api = makeApi(board, () => boardFile && saveJson(boardFile, board.kept()));
  const server = createServer(async (request, response) => {
    if (await api(request, response)) return;
    const file = fileFor(request.url);
    if (!file) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    createReadStream(file).pipe(response);
  });
  return new Promise((ready) => server.listen(port, () => ready(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8137;
  await serve(port, process.env.BOARD_FILE ?? BOARD_FILE);
  console.log(`Dollop is rolling at http://localhost:${port}`);
}
