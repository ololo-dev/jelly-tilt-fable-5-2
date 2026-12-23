// Drawing scenery in tests: a camera that looks at a place, the colours a drawing used.

import { makeCamera, resizeCamera } from '../../src/view/camera.js';
import { growPlants } from '../../src/view/plantBeds.js';
import { LEVEL_1 } from './drive.js';
import { fakeContext } from './fakePage.js';

export function camera(x = 10, width = 1280, height = 720) {
  const cam = makeCamera();
  resizeCamera(cam, width, height);
  cam.x = x;
  cam.y = 3;
  return cam;
}

/** Fill and stroke colours in the order they were used on a recording context. */
export function coloursUsed(draw) {
  const used = [];
  const ctx = fakeContext();
  const recorder = new Proxy(ctx, {
    set(target, name, value) {
      if (name === 'fillStyle' || name === 'strokeStyle') used.push(value);
      target[name] = value;
      return true;
    },
  });
  draw(recorder);
  return { used, ctx };
}

/** The grass of level 1, where it grows now: among the plants. */
export function grassOf(scenery) {
  return growPlants(LEVEL_1, scenery.groundRuns).filter((plant) => plant.kind === 'grass');
}
