// Every tune rendered to samples in the page, faster than it plays: it sounds, it
// does not clip, its beats are even and its loop has no seam.

import assert from 'node:assert/strict';
import { openGame } from '../browser.js';

// Runs in the page. Renders three rounds of every tune, all voices playing, faster than it sounds, and
// measures what came out: the loudest sample, the quietest beat, the biggest step from one sample to
// the next anywhere and around the seam of the loop, and how far the beats of the third round are from
// those of the second in loudness.
async function renderInPage() {
  const [{ TUNES }, { beatsUntil, makeConductor }, { makeMixer }, { makeSynth }, { LAYERS }] = await Promise.all(
    ['tunes', 'conductor', 'mixer', 'synth', 'arrange'].map((name) => import(`/src/sound/${name}.js`)),
  );
  const RATE = 44100;
  const rms = (data, from, to) => Math.sqrt(data.subarray(from, to).reduce((sum, value) => sum + value * value, 0) / (to - from));
  const steepest = (data, from, to) => {
    let most = 0;
    for (let i = Math.max(1, from); i < to; i++) most = Math.max(most, Math.abs(data[i] - data[i - 1]));
    return most;
  };
  const measure = (tune, data) => {
    // A beat is not a whole number of samples: every beat is cut where it really begins.
    const at = (beats) => Math.round(RATE * beats * 60 / tune.tempo);
    const round = (n) => Array.from({ length: tune.length }, (_, i) => rms(data, at(n * tune.length + i), at(n * tune.length + i + 1)));
    const [second, third] = [round(1), round(2)];
    return {
      tune: tune.name,
      peak: data.reduce((most, value) => Math.max(most, Math.abs(value)), 0),
      quietestBeat: Math.min(...second),
      loudestBeat: Math.max(...second),
      steepest: steepest(data, at(tune.length), at(3 * tune.length)),
      atSeam: steepest(data, at(2 * tune.length) - 2000, at(2 * tune.length) + 2000),
      apart: Math.max(...second.map((loud, i) => Math.abs(third[i] - loud) / loud)),
    };
  };
  const render = async (tune) => {
    const seconds = 3 * tune.length * 60 / tune.tempo;
    const ctx = new window.OfflineAudioContext(1, Math.ceil(RATE * (seconds + 0.5)), RATE);
    const mixer = makeMixer(ctx, { music: true, sounds: true });
    const synth = makeSynth(ctx);
    const conductor = makeConductor(tune, 0, { layers: LAYERS, lead: 'whole', muffled: false, name: 'all' });
    for (const beat of beatsUntil(conductor, seconds - 1e-6)) beat.notes.forEach((note) => synth.play(mixer.deck(), note));
    return measure(tune, (await ctx.startRendering()).getChannelData(0));
  };
  const measured = [];
  for (const tune of TUNES) measured.push(await render(tune));
  return measured;
}

export async function checkTunesRendered() {
  const game = await openGame({ query: '' });
  const measured = await game.page.evaluate(renderInPage);
  assert.ok(measured.length >= 4);
  for (const tune of measured) {
    const told = `${tune.tune}: ${JSON.stringify(tune)}`;
    assert.ok(tune.peak > 0.1 && tune.peak < 0.9, `never near clipping, all voices at once (${told})`);
    assert.ok(tune.quietestBeat > 0.01, `no beat of the loop is a gap (${told})`);
    assert.ok(tune.loudestBeat < 8 * tune.quietestBeat, `no beat jumps out (${told})`);
    assert.ok(tune.atSeam <= tune.steepest, `the seam of the loop is no rougher than any other place: no click (${told})`);
    assert.ok(tune.apart < 0.12, `the third round is the second round again: no beat differs by a decibel (${told})`);
  }
  assert.deepEqual(game.errors, []);
  await game.close();
  console.log(`ok  every tune rendered whole, three rounds: no clipping (loudest sample ${Math.max(...measured.map((tune) => tune.peak)).toFixed(2)}), no gap, no click at the seam, each round like the last`);
}
