// Sends a finished run to the tables: its recording, to be judged by the server.
// One line on the card after the level says how that went.

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th", 23 -> "23rd". */
export function ordinal(n) {
  const ending = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${ending}`;
}

const REFUSALS = {
  'too long': 'Too long a run for the tables.',
  'not finished': 'The tables played this run and it did not reach the flag.',
};

export const OUT_OF_REACH = 'The tables are out of reach. Your stars are kept here.';

/** What the card says about a run that was sent. @param {object | null} answer  the server's, or null */
export function lineOf(answer) {
  if (!answer) return OUT_OF_REACH;
  if (!answer.entered) return REFUSALS[answer.reason] ?? 'The tables did not take this run.';
  return answer.improved ? `On the tables: ${ordinal(answer.place)} on this level.` : `Your best run stands: ${ordinal(answer.place)} on this level.`;
}

/**
 * @param {ReturnType<import('./boardClient.js').makeBoardClient>} client
 * @param {ReturnType<import('./store.js').makeStore>} store
 * @param {ReturnType<import('./nameAsk.js').makeNameAsk>} nameAsk
 * @param {(line: string) => void} show  writes the line on the card
 */
export function makeSender(client, store, nameAsk, show) {
  // Which run the line is about: an answer that comes back after the player has moved on is dropped.
  let turn = 0;

  async function send(name, result, recording) {
    const mine = turn;
    show('Sending your run to the tables…');
    const answer = await client.send(name, result.level, recording);
    if (mine === turn) show(lineOf(answer));
  }

  return {
    /** A run played by hand has reached the flag. */
    finished(result, recording) {
      turn++;
      const name = store.name();
      if (name) return send(name, result, recording);
      if (store.wasAsked()) return show('Give a name in the tables to enter your runs.');
      show('');
      return nameAsk.ask((given) => (given ? send(given, result, recording) : show('No name, no place on the tables: your stars are kept here.')));
    },
    /** The level started again, or the run does not count: the line goes. */
    clear() {
      turn++;
      show('');
    },
  };
}
