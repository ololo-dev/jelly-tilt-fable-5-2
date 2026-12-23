// A player on a stand-in audio context, for tests.

import { makePlayer } from '../../src/sound/player.js';
import { BASE, meadow } from './conducting.js';
import { fakeAudioContext } from './fakeAudio.js';

export function start(on = { music: true, sounds: true }, tune = meadow, arrangement = BASE) {
  const ctx = fakeAudioContext();
  const player = makePlayer(ctx, { ...on }, tune, arrangement);
  /** Let the context's clock run, a picture at a time. */
  const run = (seconds, fps = 60) => {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      ctx.pass(1 / fps);
      player.pump();
    }
  };
  return { ctx, player, run };
}
