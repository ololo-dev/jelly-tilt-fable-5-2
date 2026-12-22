// GitHub Pages serves files only, so there the game's own leaderboard server
// answers inside the page: same rules, same replay of every run, but the
// tables are kept in this browser and not shared.
import { makeBoard } from '../src/board/board.js';
import { LEVELS } from '../src/rules/levels.js';
import { makeApi } from '../src/server/api.js';
import { loadJson, saveJson } from '../src/server/keep.js';

const FILE = '/data/board.json';
const network = window.fetch.bind(window);
let api;

function start() {
  const board = makeBoard(LEVELS, loadJson(FILE));
  return makeApi(board, () => saveJson(FILE, board.kept()));
}

window.fetch = async (url, options = {}) => {
  if (typeof url !== 'string' || !url.startsWith('/api/')) return network(url, options);
  api ??= start();
  const answer = { status: 200, headers: {}, body: '' };
  const request = {
    method: options.method ?? 'GET',
    url,
    async *[Symbol.asyncIterator]() {
      if (options.body) yield new TextEncoder().encode(options.body);
    },
  };
  await api(request, {
    writeHead: (status, headers) => Object.assign(answer, { status, headers }),
    end: (body) => void (answer.body = body),
  });
  return new Response(answer.body, answer);
};
