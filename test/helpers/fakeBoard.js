// Stand-ins for the leaderboard's server and for the browser's storage, for tests of the page.

import { setImmediate } from 'node:timers';
import { makeBoard } from '../../src/board/board.js';
import { LEVELS } from '../../src/rules/levels.js';

/** A storage like the browser's, that can be looked into. */
export function fakeStorage(kept = {}) {
  return {
    kept,
    getItem: (key) => kept[key] ?? null,
    setItem: (key, value) => { kept[key] = String(value); },
    removeItem: (key) => { delete kept[key]; },
  };
}

/**
 * A fetch that answers from a real board, the way the server's /api does, without a network.
 * `server.down = true` makes it unreachable; `server.calls` lists what was asked.
 */
export function fakeServer(levels = LEVELS.slice(0, 2)) {
  const board = makeBoard(levels);
  const server = {
    board,
    down: false,
    calls: [],
    async fetch(url, init = {}) {
      server.calls.push(`${init.method ?? 'GET'} ${url}`);
      if (server.down) throw new TypeError('Failed to fetch');
      const asked = new URL(url, 'http://localhost');
      const level = Number(asked.searchParams.get('level'));
      const name = asked.searchParams.get('name');
      const answers = {
        '/api/runs': () => board.submit(JSON.parse(init.body)),
        '/api/board': () => board.tables(level, name),
        '/api/run': () => board.run(level, name),
      };
      const data = answers[asked.pathname]?.() ?? { error: 'not found' };
      return { json: async () => JSON.parse(JSON.stringify(data)) };
    },
  };
  return server;
}

/** Let everything that was promised happen. */
export const settle = () => new Promise((done) => setImmediate(done));
