// Stand-ins for the few Node functions the leaderboard uses, so that it can
// run in a page. The tables are kept in localStorage.
const drafts = new Map();
const keyOf = (file) => `dollop-fable-pages:${file}`;

export const dirname = (file) => file.slice(0, file.lastIndexOf('/'));
export const mkdirSync = () => {};
export const readFileSync = (file) => localStorage.getItem(keyOf(file)) ?? 'null';
export const writeFileSync = (file, text) => void drafts.set(file, text);
export function renameSync(from, to) {
  try {
    localStorage.setItem(keyOf(to), drafts.get(from));
  } catch {
    // Without storage the tables live as long as the page.
  }
  drafts.delete(from);
}
