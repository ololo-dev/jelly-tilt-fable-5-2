#!/usr/bin/env node
// Takes pictures or a recording of the running game, for whoever asks:
//   node tools/shot.js <out-dir> [--size 375x667] [--touch] [--video run.webm] [--query ?demo] step...
// Steps are described in tools/browser.js, for example:
//   node tools/shot.js out hold:right "until:s.tilt > 0.52 && s.x > 9" shot:tilt.png
//   node tools/shot.js out --size 375x667 --touch wait:1 shot:phone.png

import { film } from './browser.js';

function parse(args) {
  const [out, ...rest] = args;
  const options = { out, steps: [] };
  while (rest.length) {
    const arg = rest.shift();
    if (arg === '--touch') options.touch = true;
    else if (arg === '--video') options.video = rest.shift();
    else if (arg === '--query') options.query = rest.shift();
    else if (arg === '--size') [options.width, options.height] = rest.shift().split('x').map(Number);
    else options.steps.push(arg);
  }
  return options;
}

console.log(JSON.stringify(await film(parse(process.argv.slice(2)))));
