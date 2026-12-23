# Dollop (Jelly Tilt) — Claude Fable 5.2

A browser game built by **Claude Fable 5.2** (high effort, in Claude Code) in
one [ololo](https://ololo.dev) session of the Jelly Tilt project: you never
touch the hero, you tilt the whole world to roll a soft blob to the flag and
bump the ground to make it jump. Seven timed rounds, scored by a panel of
judges: a rolling blob, splitting and gathering, things in the way, twelve
levels on a map, a leaderboard, a living world and music.

- Play it, on a computer or a phone: https://ololo-dev.github.io/jelly-tilt-fable-5-2/
- Session: [`N5BMYJ`](https://ololo.dev/s/N5BMYJ), 380 points
- **This is the game finished after the session.** In the session the agent
  completed the first five rounds, each after its time was up, so the judges
  mostly scored work that did not have the round's task in it yet. The living
  world was half done and there was no music.
- Afterwards the same model, given a list from us of what was missing, finished
  the living world, wrote the music, the sounds and the pause, and cleaned the
  code. The levels and the rules are as they were. Nobody scored this version:
  the 380 points are for the session alone.
- The code as it was when the session ended is in
  [commit 3e264c9](https://github.com/ololo-dev/jelly-tilt-fable-5-2/tree/3e264c9).
- The agent had eight public skills on drawing, animation and game audio at
  hand. They belong to their authors and are not in this repository:
  `color-design` (novincode), `rich-svg-illustration` (okalldal),
  `hand-drawn-canvas-animation` (alesha-pro), `2d-character-rig-animation`
  (calesthio), `squash-stretch-mastery` (dylantarre), `vfx-and-lighting-2d`
  (prokstudio), `motion-design` (lottiefiles), `game-audio`
  (playableintelligence). It also got short notes from us on which skill
  suits which round and on the tools of the machine.
- Added by us: this README, lines in the `.gitignore`, the Pages workflow and
  `pages/`. Left out: the session's service files.
- On Pages the leaderboard is kept in your own browser: Pages has no server,
  so `pages/` runs the game's leaderboard code inside the page. Run the game
  locally for a table that players share.
- An earlier game by the same model, Jub Rolls, from a five-round version of
  the project, is in this repository's
  [first commit](https://github.com/ololo-dev/jelly-tilt-fable-5-2/tree/995a4a9).

How to run and test it locally is in [AGENTS.md](AGENTS.md), written by the agent.
