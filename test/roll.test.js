import assert from 'node:assert/strict';
import { test } from 'node:test';
import { start } from './helpers/playing.js';

test('the rolling is one hiss that follows the speed smoothly, and is silent with the sounds off', () => {
  const { ctx, player } = start();
  const hiss = ctx.made.find((node) => node.kind === 'hiss' && node.startedAt !== null && node.stoppedAt === null);
  assert.ok(hiss && hiss.loop, 'it never stops; it is only turned down');
  const gain = ctx.made.filter((node) => node.kind === 'gain').find((node) => node.gain.value === 0 && node.gain.events.length === 0);
  player.rolling(6);
  player.rolling(2);
  player.rolling(0);
  const [fast, slow, still] = gain.gain.events;
  assert.ok(fast.kind === 'setTargetAtTime' && fast.constant > 0.02, 'eased, not stepped');
  assert.ok(fast.value > slow.value && slow.value > 0 && still.value === 0);
  player.turnOn('sounds', false);
  player.rolling(6);
  assert.equal(gain.gain.events.at(-1).value, 0);
});
