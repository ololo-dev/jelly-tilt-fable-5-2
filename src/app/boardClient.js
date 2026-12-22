// Talks to the leaderboard of the server that serves the game. Every call resolves:
// with what the server said, or with null when the server could not be reached (or is
// one that only hands out files, with no leaderboard behind it).

const path = (what, level, name) => `/api/${what}?level=${level}&name=${encodeURIComponent(name ?? '')}`;

/** @param {typeof fetch} fetch  the page's own */
export function makeBoardClient(fetch) {
  async function call(url, init) {
    try {
      const response = await fetch(url, init);
      const data = await response.json();
      return typeof data === 'object' && data !== null && !data.error ? data : null;
    } catch {
      return null;
    }
  }
  return {
    /** The table of a level and of the world, with the rows of `name` found in them. */
    tables: (level, name) => call(path('board', level, name)),
    /** The recording behind an entry. */
    run: (level, name) => call(path('run', level, name)),
    /** Send a run to be judged: its recording, not its result. */
    send: (name, level, recording) => call('/api/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, level, recording }),
    }),
  };
}
