// The leaderboard over HTTP, as the game's own server offers it:
//   GET  /api/board?level=3&name=Ann   the table of a level and of the world
//   GET  /api/run?level=3&name=Ann     the recording behind an entry, to be watched
//   POST /api/runs  {name, level, recording}   a run to be judged and entered

/** A body larger than this is not a run, bytes. */
const MAX_BODY = 400_000;

function send(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

// The body of a request as JSON; rejects when it is too large or is not JSON.
async function bodyOf(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY) throw new RangeError('too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

/**
 * @param {ReturnType<import('../board/board.js').makeBoard>} board
 * @param {() => void} save  called when the tables have changed
 * @returns {(request: import('node:http').IncomingMessage, response: import('node:http').ServerResponse) => Promise<boolean>}
 *   answers a request for the leaderboard; resolves false when the request is for something else
 */
export function makeApi(board, save) {
  async function takeRun(request, response) {
    let sent;
    try {
      sent = await bodyOf(request);
    } catch (error) {
      return send(response, error instanceof RangeError ? 413 : 400, { entered: false, reason: 'recording' });
    }
    const answer = board.submit(sent);
    if (answer.improved) save();
    return send(response, answer.entered ? 200 : 422, answer);
  }

  const READS = {
    '/api/board': (level, name) => board.tables(level, name),
    '/api/run': (level, name) => board.run(level, name),
  };

  function answerRead(url, response) {
    const read = READS[url.pathname];
    const found = read ? read(Number(url.searchParams.get('level')), url.searchParams.get('name') ?? '') : null;
    send(response, found ? 200 : 404, found ?? { error: 'not found' });
  }

  return async function api(request, response) {
    const url = new URL(request.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) return false;
    if (request.method === 'POST' && url.pathname === '/api/runs') await takeRun(request, response);
    else if (request.method === 'GET') answerRead(url, response);
    else send(response, 404, { error: 'not found' });
    return true;
  };
}
